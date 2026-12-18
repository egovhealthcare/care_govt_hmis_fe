import { firstPath } from "@/lib/questionnaireActions/handlers/firstPath";
import type { OutcomeHandler } from "@/lib/questionnaireActions/handlers/types";
import { isCarePath } from "@/lib/questionnaireActions/navigation";
import { isRecord } from "@/lib/questionnaireActions/outcomes";

/**
 * Action: "Redirect to path" (backend: `instructions/redirect_to_path.py`).
 *
 * The backend checks the path and fills in its :facilityId, :patientId and
 * :encounterId. This handler opens it as is, and only if it is a CARE path.
 */

export const REDIRECT_TO_PATH_SLUG = "redirect_to_path";

/** The CARE path the results ask for, or null. */
export function pathFromResults(results: unknown): string | null {
  if (!isRecord(results) || results.performed !== true) return null;
  return isCarePath(results.path) ? results.path : null;
}

export const redirectToPathHandler: OutcomeHandler = {
  slug: REDIRECT_TO_PATH_SLUG,
  handle(outcomes, { openPage }) {
    const path = firstPath(outcomes, REDIRECT_TO_PATH_SLUG, pathFromResults);
    if (path) openPage(path);
  },
};
