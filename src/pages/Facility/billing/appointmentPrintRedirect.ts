import { navigate } from "@/lib/router/navigate";

const APPOINTMENT_SOURCE_URL_PATTERN =
  /^\/facility\/[^/]+\/patient\/[^/]+\/appointments\/[^/?#]+\/?$/;

interface AppointmentPrintRedirectDecision {
  currentPath?: string;
  sourceUrl?: string;
  printUrl?: string;
  reason:
    | "browser_unavailable"
    | "missing_source_url"
    | "not_appointment_source_url"
    | "appointment_source_url";
}

export const getAppointmentPrintRedirectDecision =
  (): AppointmentPrintRedirectDecision => {
    if (typeof window === "undefined") {
      return { reason: "browser_unavailable" };
    }

    const searchParams = new URLSearchParams(window.location.search);
    const sourceUrl =
      searchParams.get("sourceUrl") ?? searchParams.get("source_url");
    const currentPath = `${window.location.pathname}${window.location.search}`;

    if (!sourceUrl) {
      return {
        currentPath,
        reason: "missing_source_url",
      };
    }

    if (!APPOINTMENT_SOURCE_URL_PATTERN.test(sourceUrl)) {
      return {
        currentPath,
        sourceUrl,
        reason: "not_appointment_source_url",
      };
    }

    return {
      currentPath,
      sourceUrl,
      printUrl: `${sourceUrl.replace(/\/$/, "")}/print`,
      reason: "appointment_source_url",
    };
  };

export function redirectToAppointmentPrintFromSourceUrl() {
  const appointmentPrintRedirect = getAppointmentPrintRedirectDecision();

  if (!appointmentPrintRedirect.printUrl) {
    return false;
  }

  const invoiceUrl = `${window.location.pathname.replace(/\/pay$/, "")}${window.location.search}`;
  window.history.replaceState(window.history.state, "", invoiceUrl);
  navigate({ href: appointmentPrintRedirect.printUrl });
  return true;
}
