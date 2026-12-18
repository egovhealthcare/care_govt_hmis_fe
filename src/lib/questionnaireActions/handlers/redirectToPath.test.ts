import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HANDLERS } from "@/lib/questionnaireActions/handlers";
import {
  REDIRECT_TO_PATH_SLUG,
  pathFromResults,
} from "@/lib/questionnaireActions/handlers/redirectToPath";
import { REDIRECT_TO_QUESTIONNAIRE_SLUG } from "@/lib/questionnaireActions/handlers/redirectToQuestionnaire";
import {
  installOutcomeListener,
  resetOutcomeListener,
  setPluginRouter,
} from "@/lib/questionnaireActions/outcomeListener";
import { type FakeRouter, fakeRouter } from "@/lib/questionnaireActions/test/fakeRouter";

const facility = "8c5d2b1e-2f0a-4a8e-9d3b-1c2d3e4f5a6b";
const patient = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const encounter = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";
const accounts = `/facility/${facility}/patient/${patient}/accounts?status=active`;

const toPath = (path: unknown) => ({
  slug: REDIRECT_TO_PATH_SLUG,
  instruction_type: "REDIRECT",
  results: { performed: true, path, message: "Opening the page" },
});

describe("pathFromResults", () => {
  it("opens a filled-in CARE path", () => {
    expect(pathFromResults(toPath(accounts).results)).toBe(accounts);
  });

  it("opens only CARE paths", () => {
    for (const path of ["https://example.com", "//evil.example", "javascript:alert(1)", "relative/path", null, 3]) {
      expect(pathFromResults(toPath(path).results)).toBeNull();
    }
  });

  it("opens nothing when the backend did not perform the redirect", () => {
    for (const results of [{ performed: false, message: "No" }, { performed: "yes", path: accounts }, null, "x"]) {
      expect(pathFromResults(results)).toBeNull();
    }
  });
});

describe("redirects, through the listener", () => {
  let queryClient: QueryClient;
  let router: FakeRouter;

  afterEach(() => {
    resetOutcomeListener();
    queryClient?.clear();
  });

  /** Submits like CARE's fill page: real query client, and the page leaves
   *  (router goes pending) inside the mutation's own onSuccess. */
  async function submit(actions: unknown[]) {
    queryClient = new QueryClient();
    router = fakeRouter();
    setPluginRouter(router);
    installOutcomeListener(queryClient, HANDLERS);
    await new MutationObserver(queryClient, {
      mutationFn: async () => ({
        results: [{ reference_id: "questionnaire", status_code: 200, data: { _actions: actions } }],
      }),
      onSuccess: () => {
        router.state.status = "pending";
      },
    }).mutate();
    // The listener waits for CARE's own exit navigation instead of racing it.
    await vi.waitFor(() => expect(router.listenerCount()).toBe(1));
    expect(router.navigate).not.toHaveBeenCalled();
    router.resolve();
  }

  it("opens the path once CARE's own exit navigation settles", async () => {
    await submit([toPath(accounts)]);
    expect(router.navigate).toHaveBeenCalledExactlyOnceWith({ href: accounts });
  });

  it("opens only the first redirect of a save", async () => {
    const toQuestionnaire = {
      slug: REDIRECT_TO_QUESTIONNAIRE_SLUG,
      instruction_type: "REDIRECT",
      results: {
        performed: true,
        patient,
        encounter,
        facility,
        questionnaire: { id: "3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f", subject_type: "encounter" },
        message: "Opening “Follow-up”",
      },
    };
    await submit([toPath(accounts), toQuestionnaire]);
    expect(router.navigate).toHaveBeenCalledExactlyOnceWith({ href: accounts });
  });
});
