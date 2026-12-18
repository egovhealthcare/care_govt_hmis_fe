/**
 * Reads questionnaire action results out of a write response.
 *
 * When a questionnaire is submitted, CARE runs the form's actions and
 * attaches what each instruction reported as `_actions`:
 * `{slug, instruction_type, results}`. The encounter fill page submits
 * through the batch endpoint, so the list sits on each sub-result's `data`.
 */

export interface ActionOutcome {
  /** The instruction's slug, as registered by the backend. */
  slug: string;
  /** NOTIFY, REDIRECT, PERFORMED, … */
  instruction_type: string;
  /** Whatever the instruction's `evaluate()` returned. */
  results: unknown;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isOutcome(value: unknown): value is ActionOutcome {
  return (
    isRecord(value) &&
    typeof value.slug === "string" &&
    typeof value.instruction_type === "string"
  );
}

/** One list per submission; records with action configurations nest one
 *  list per configuration, so one level is flattened. */
function outcomesOf(body: unknown): ActionOutcome[] {
  if (!isRecord(body) || !Array.isArray(body._actions)) return [];
  return body._actions
    .flatMap((entry: unknown) => (Array.isArray(entry) ? entry : [entry]))
    .filter(isOutcome);
}

/** Every action outcome in a write response, in the order CARE reported
 *  them, whether the write was a single request or a batch. */
export function collectOutcomes(data: unknown): ActionOutcome[] {
  const outcomes = outcomesOf(data);
  if (isRecord(data) && Array.isArray(data.results)) {
    for (const result of data.results) {
      if (isRecord(result)) outcomes.push(...outcomesOf(result.data));
    }
  }
  return outcomes;
}

// CARE external ids are UUIDs. Handlers that put ids from a response into a
// URL should refuse anything else.
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
