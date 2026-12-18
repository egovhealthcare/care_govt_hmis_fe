import { firstPath } from "@/lib/questionnaireActions/handlers/firstPath";
import type { OutcomeHandler } from "@/lib/questionnaireActions/handlers/types";
import { isRecord, isUuid } from "@/lib/questionnaireActions/outcomes";

/**
 * Action: "Redirect to questionnaire" (backend:
 * `instructions/redirect_to_questionnaire.py`).
 *
 * The backend resolves and checks the questionnaire and reports it with the
 * patient, encounter and facility. This handler owns the CARE route it maps
 * to, and opens it.
 */

export const REDIRECT_TO_QUESTIONNAIRE_SLUG = "redirect_to_questionnaire";

/** The fill page for the questionnaire the results name, or null when they
 *  don't name one this handler can open. Every id must be a UUID, so a
 *  response cannot steer the URL. */
export function questionnairePath(results: unknown): string | null {
  if (!isRecord(results) || results.performed !== true) return null;
  const { patient, encounter, facility, questionnaire } = results;
  if (!isUuid(patient)) return null;
  if (!isRecord(questionnaire) || !isUuid(questionnaire.id)) return null;
  if (questionnaire.subject_type === "encounter") {
    return isUuid(facility) && isUuid(encounter)
      ? `/facility/${facility}/patient/${patient}/encounter/${encounter}/questionnaire/${questionnaire.id}`
      : null;
  }
  if (questionnaire.subject_type === "patient") {
    const patientPath = isUuid(facility)
      ? `/facility/${facility}/patient/${patient}`
      : `/patient/${patient}`;
    return `${patientPath}/questionnaire/${questionnaire.id}`;
  }
  return null;
}

export const redirectToQuestionnaireHandler: OutcomeHandler = {
  slug: REDIRECT_TO_QUESTIONNAIRE_SLUG,
  handle(outcomes, { openPage }) {
    const path = firstPath(
      outcomes,
      REDIRECT_TO_QUESTIONNAIRE_SLUG,
      questionnairePath,
    );
    if (path) openPage(path);
  },
};
