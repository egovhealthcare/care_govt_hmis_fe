import type { QueryClient } from "@tanstack/react-query";

import type { PluginRouter } from "@/lib/questionnaireActions/navigation";
import type { ActionOutcome } from "@/lib/questionnaireActions/outcomes";

/** What a handler gets besides its outcomes. */
export interface HandlerContext {
  /** CARE's router. */
  router: PluginRouter;
  /** CARE's query client, e.g. to refresh data an action changed. */
  queryClient: QueryClient;
  /**
   * Opens a CARE path in the app once CARE has left the submitted form.
   * Anything else, web addresses included, is refused.
   *
   * Only one page opens per write: the first call wins. Handlers are called
   * in the order their actions ran, so when several actions redirect, the
   * author's first one decides. Returns whether this call will open the
   * page.
   */
  openPage: (url: string) => boolean;
}

/**
 * Does in the browser what one backend instruction asks for.
 *
 * Most actions need no handler: CARE already shows any outcome that has a
 * `message` as a toast, and an action that changes data does so on the
 * server. Write one only for an effect that has to happen in the browser,
 * such as opening a page.
 */
export interface OutcomeHandler {
  /** The backend instruction's slug. */
  slug: string;
  /**
   * Called once per successful write that has outcomes for `slug`, with all
   * of them in the order CARE reported them. Errors are caught and logged,
   * so one handler cannot stop another.
   */
  handle: (outcomes: ActionOutcome[], context: HandlerContext) => void;
}
