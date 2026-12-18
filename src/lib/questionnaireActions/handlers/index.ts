import { redirectToPathHandler } from "@/lib/questionnaireActions/handlers/redirectToPath";
import { redirectToQuestionnaireHandler } from "@/lib/questionnaireActions/handlers/redirectToQuestionnaire";
import type { OutcomeHandler } from "@/lib/questionnaireActions/handlers/types";

/**
 * The browser side of the questionnaire actions from the backend's
 * `questionnaire_actions` plug, one per backend instruction
 * that needs it. Instructions without an entry here still work: CARE toasts
 * their messages, and their server-side effects need nothing from the
 * browser.
 *
 * To add one, write a module in this folder that exports an
 * `OutcomeHandler` whose `slug` is the backend instruction's slug, and list
 * it here. See README.md ("Questionnaire actions").
 */
export const HANDLERS: OutcomeHandler[] = [
  redirectToQuestionnaireHandler,
  redirectToPathHandler,
];
