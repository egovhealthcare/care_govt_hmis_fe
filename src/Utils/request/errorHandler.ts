/**
 * Plug-local HTTP error handler.
 *
 * Why this exists: when the plug's `query.ts` throws `HTTPError`, the host's
 * `mutationCache.onError = handleHttpError` runs against an `HTTPError` class
 * from a *different* module instance (federated plug bundles its own copy of
 * `Utils/request/types.ts`). The host's `error instanceof HTTPError` check
 * therefore returns `false`, so it falls back to `toast.error(error.message)`
 * — which is the hardcoded "Request Failed" string.
 *
 * To get useful messages we run the same logic the host does, but inside the
 * plug, against the plug's own `HTTPError`. The thrown error is then marked
 * `silent: true` so the host's handler skips it and we don't double-toast.
 */
import { t } from "i18next";
import { toast } from "sonner";

import * as Notifications from "@/Utils/Notifications";
import {
  HTTPError,
  HTTPErrorCause,
  StructuredError,
} from "@/Utils/request/types";
import { navigate } from "@/lib/router/navigate";
import { BatchSubResponse } from "@/types/superBatch/superBatch";

export function handleHttpError(error: Error) {
  // Skip handling silent errors and AbortError
  if (("silent" in error && error.silent) || error.name === "AbortError") {
    return;
  }

  if (!(error instanceof HTTPError)) {
    toast.error(error.message || t("something_went_wrong"));
    return;
  }

  const cause = error.cause;

  if (isNotFound(error)) {
    toast.error((cause?.detail as string) || t("not_found"));
    return;
  }

  if (contentTooLarge(error)) {
    toast.error(t("file_too_large"));
    return;
  }

  if (isSessionExpired(cause)) {
    handleSessionExpired();
    return;
  }

  if (isBadRequest(error)) {
    if (isBatchRequestError(error)) {
      handleBatchRequestError(error);
      return;
    }

    if (Array.isArray(cause)) {
      let handled = false;
      for (const obj of cause) {
        const errs = obj.errors;
        if (isPydanticError(errs)) {
          handled = true;
          handlePydanticErrors(errs);
          continue;
        }
      }
      if (handled) return;
    }

    const errs = cause?.errors;
    if (isPydanticError(errs)) {
      handlePydanticErrors(errs);
      return;
    }

    if (isStructuredError(cause)) {
      handleStructuredErrors(cause);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-deprecated
    Notifications.BadRequest({ errs });
    return;
  }

  toast.error((cause?.detail as string) || t("something_went_wrong"));
}

function isSessionExpired(error: HTTPError["cause"]) {
  return (
    // If Authorization header is not valid
    error?.code === "token_not_valid" ||
    // If Authorization header is not provided
    error?.detail === "Authentication credentials were not provided."
  );
}

function handleSessionExpired() {
  if (!location.pathname.startsWith("/session-expired")) {
    navigate({ href: `/session-expired?redirect=${window.location.href}` });
  }
}

function isBadRequest(error: HTTPError) {
  return error.status === 400 || error.status === 406;
}

function isNotFound(error: HTTPError) {
  return error.status === 404;
}

function contentTooLarge(error: HTTPError) {
  return error.status === 413;
}

type PydanticError = {
  type: string;
  loc?: (string | number)[];
  msg: string | Record<string, string>;
  input?: unknown;
  url?: string;
};

function isStructuredError(err: HTTPError["cause"]): err is StructuredError {
  return typeof err === "object" && !Array.isArray(err);
}

function handleStructuredErrors(cause: StructuredError) {
  for (const value of Object.values(cause)) {
    if (Array.isArray(value)) {
      value.forEach((err: unknown) => {
        if (typeof err === "string") {
          toast.error(err);
        } else if (err && typeof err === "object") {
          // Handle object errors - extract meaningful error messages
          const errorObj = err as Record<string, unknown>;
          const errorFields = ["detail", "msg", "error", "message"] as const;
          const errorMessage = errorFields
            .map((field) => errorObj[field])
            .find(
              (message): message is string =>
                typeof message === "string" && message.length > 0,
            );

          toast.error(errorMessage || t("something_went_wrong"));
        }
      });
      return;
    }
    if (typeof value === "string") {
      toast.error(value);
      return;
    }
  }
}

function isPydanticError(errors: unknown): errors is PydanticError[] {
  return (
    Array.isArray(errors) &&
    errors.every(
      (error) => typeof error === "object" && error !== null && "type" in error,
    )
  );
}

function handlePydanticErrors(errors: PydanticError[]) {
  errors.map(({ type, loc, msg }) => {
    const message = typeof msg === "string" ? msg : Object.values(msg)[0];
    if (!loc?.length) {
      toast.error(message);
      return;
    }
    type = type
      .replace("_", " ")
      .replace(/\b\w/g, (char) => char.toUpperCase());
    toast.error(message, {
      description: `${type}: '${loc.map((part) => (typeof part === "number" ? part + 1 : part)).join(".")}'`,
      duration: 8000,
    });
  });
}

function isBatchRequestError(error: HTTPError) {
  return isBadRequest(error) && error.cause && "results" in error.cause;
}

function handleBatchRequestError(error: HTTPError) {
  const cause = error.cause as { results: BatchSubResponse<HTTPErrorCause>[] };

  const firstError = cause.results.find((result) => result.status_code >= 400);

  if (!firstError) {
    return;
  }

  handleHttpError(
    new HTTPError({
      message: `Sub-request ${firstError.reference_id} failed with status ${firstError.status_code}`,
      status: firstError.status_code,
      silent: false,
      cause: firstError.data,
    }),
  );
}
