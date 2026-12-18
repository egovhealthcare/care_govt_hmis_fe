import type { OutcomeHandler } from "@/lib/questionnaireActions/handlers/types";
import {
  type ActionOutcome,
  isRecord,
  isUuid,
} from "@/lib/questionnaireActions/outcomes";

/**
 * Action: "Redirect" (backend: `instructions/redirect.py`).
 *
 * The backend resolves and checks where the submitter goes — another
 * questionnaire, a report, or a patient or encounter page — and reports it
 * in `results`. This handler owns the CARE route each destination maps to,
 * and opens it.
 */

export const REDIRECT_SLUG = "redirect";

/** The patient and encounter tabs the backend may name; anything else is
 *  refused, so a response cannot steer the URL. */
export const PATIENT_PAGES = [
  "updates",
  "demography",
  "appointments",
  "encounters",
  "notes",
  "files",
  "accounts",
  "clinical_history",
] as const;
export const ENCOUNTER_PAGES = [
  "updates",
  "medicines",
  "notes",
  "files",
  "service_requests",
] as const;

// Report template slugs, as CARE's report route takes them.
const SLUG_PATTERN = /^[A-Za-z0-9_-]+$/;

function isSlug(value: unknown): value is string {
  return typeof value === "string" && SLUG_PATTERN.test(value);
}

function isOneOf<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return values.includes(value as T);
}

/** The CARE path a redirect's results ask for, or null when they don't ask
 *  for one this handler can open (`performed: false`, a missing id, an
 *  unknown page). */
export function redirectPath(results: unknown): string | null {
  if (!isRecord(results) || results.performed !== true) return null;
  const { destination, patient, encounter, facility, page } = results;
  if (!isUuid(patient)) return null;
  const hasEncounter = isUuid(encounter) && isUuid(facility);
  const patientPath = isUuid(facility)
    ? `/facility/${facility}/patient/${patient}`
    : null;
  const encounterPath = hasEncounter
    ? `/facility/${facility}/patient/${patient}/encounter/${encounter}`
    : null;

  switch (destination) {
    case "questionnaire": {
      const questionnaire = results.questionnaire;
      if (!isRecord(questionnaire) || !isUuid(questionnaire.id)) return null;
      if (questionnaire.subject_type === "encounter") {
        return encounterPath
          ? `${encounterPath}/questionnaire/${questionnaire.id}`
          : null;
      }
      if (questionnaire.subject_type === "patient") {
        return `${patientPath ?? `/patient/${patient}`}/questionnaire/${questionnaire.id}`;
      }
      return null;
    }
    case "report": {
      const template = results.template;
      if (!isRecord(template) || !isSlug(template.slug)) return null;
      if (template.subject === "encounter") {
        return encounterPath
          ? `${encounterPath}/report/template/${template.slug}`
          : null;
      }
      if (template.subject === "patient") {
        return patientPath
          ? `${patientPath}/report/template/${template.slug}`
          : null;
      }
      return null;
    }
    case "patient":
      return patientPath && isOneOf(PATIENT_PAGES, page)
        ? `${patientPath}/${page}`
        : null;
    case "encounter":
      return encounterPath && isOneOf(ENCOUNTER_PAGES, page)
        ? `${encounterPath}/${page}`
        : null;
    default:
      return null;
  }
}

/** The first page the outcomes ask to open. An outcome the backend could
 *  not perform is skipped: CARE already shows its message as a toast. */
export function findRedirect(outcomes: ActionOutcome[]): string | null {
  for (const outcome of outcomes) {
    if (
      outcome.slug !== REDIRECT_SLUG ||
      outcome.instruction_type !== "REDIRECT"
    ) {
      continue;
    }
    const path = redirectPath(outcome.results);
    if (path) return path;
  }
  return null;
}

export const redirectHandler: OutcomeHandler = {
  slug: REDIRECT_SLUG,
  handle(outcomes, { openPage }) {
    // If several actions redirect in one submission, the first one wins.
    const path = findRedirect(outcomes);
    if (path) openPage(path);
  },
};
