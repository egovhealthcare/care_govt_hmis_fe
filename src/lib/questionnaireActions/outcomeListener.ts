import type { MutationCache, QueryClient } from "@tanstack/react-query";

import type { HandlerContext, OutcomeHandler } from "@/lib/questionnaireActions/handlers/types";
import {
  type PluginRouter,
  afterExit,
  afterWritesSettle,
  isCarePath,
} from "@/lib/questionnaireActions/navigation";
import { type ActionOutcome, collectOutcomes } from "@/lib/questionnaireActions/outcomes";

/** CARE's instances. */
export interface HandlerEnvironment {
  router: PluginRouter;
  queryClient: QueryClient;
}

let router: PluginRouter | null = null;
let listeningTo: MutationCache | null = null;

export function setPluginRouter(next: PluginRouter): void {
  router = next;
}

/** One write's handler context: `openPage` honours only its first call, and
 *  opens the page once the submit and CARE's navigation after it are done. */
function contextForOneWrite(env: HandlerEnvironment): HandlerContext {
  let claimed = false;
  return {
    router: env.router,
    queryClient: env.queryClient,
    openPage(url) {
      if (!isCarePath(url) || claimed) return false;
      claimed = true;
      // First the submit this write belongs to, then CARE's navigation
      // after it.
      afterWritesSettle(env.queryClient, () => {
        afterExit(env.router, () => {
          void env.router.navigate({ href: url });
        });
      });
      return true;
    },
  };
}

/**
 * Hands the action outcomes of one write to the handlers for their slugs.
 * Each handler is called at most once, with all of its outcomes, in the
 * order its first outcome appears (the order the actions ran). Outcomes no
 * handler claims are left to CARE.
 */
export function dispatchOutcomes(
  data: unknown,
  handlers: readonly OutcomeHandler[],
  env: HandlerEnvironment,
): void {
  const bySlug = new Map<string, ActionOutcome[]>();
  for (const outcome of collectOutcomes(data)) {
    const list = bySlug.get(outcome.slug);
    if (list) list.push(outcome);
    else bySlug.set(outcome.slug, [outcome]);
  }
  if (bySlug.size === 0) return;
  const context = contextForOneWrite(env);
  // Map keys keep insertion order: the order each slug first appeared.
  for (const [slug, outcomes] of bySlug) {
    const handler = handlers.find((candidate) => candidate.slug === slug);
    if (!handler) continue;
    try {
      handler.handle(outcomes, context);
    } catch (error) {
      console.error(
        `care_govt_hmis_fe questionnaire actions: the "${handler.slug}" handler failed`,
        error,
      );
    }
  }
}

/**
 * Runs the handlers whenever a write comes back with action outcomes.
 *
 * CARE's query client and router are single instances for the life of the
 * page, so this subscribes once and stays subscribed. Whatever component
 * happens to be on screen when the submit finishes does not matter: the
 * plug only needs to have been mounted once (the fill page mounts it
 * before its own submit).
 */
export function installOutcomeListener(
  queryClient: QueryClient,
  handlers: readonly OutcomeHandler[],
): void {
  const cache = queryClient.getMutationCache();
  if (listeningTo === cache) return;
  listeningTo = cache;
  cache.subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    if (!router) return;
    dispatchOutcomes(event.action.data, handlers, { router, queryClient });
  });
}

/** For tests: forget the client and router. */
export function resetOutcomeListener(): void {
  router = null;
  listeningTo = null;
}
