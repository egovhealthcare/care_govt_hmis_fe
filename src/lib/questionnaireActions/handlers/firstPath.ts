import type { ActionOutcome } from "@/lib/questionnaireActions/outcomes";

/**
 * The first page a redirect action's outcomes ask to open.
 *
 * Only outcomes of `slug` with the REDIRECT type count. One the backend could
 * not perform (`performed: false`) is skipped: CARE already shows its message
 * as a toast. `toPath` turns an outcome's `results` into a CARE path, or null
 * when it can't.
 */
export function firstPath(
  outcomes: ActionOutcome[],
  slug: string,
  toPath: (results: unknown) => string | null,
): string | null {
  for (const outcome of outcomes) {
    if (outcome.slug !== slug || outcome.instruction_type !== "REDIRECT") {
      continue;
    }
    const path = toPath(outcome.results);
    if (path) return path;
  }
  return null;
}
