/** The part of CARE's TanStack router the handlers use. */
export interface PluginRouter {
  state: { status: "pending" | "idle" };
  subscribe: (event: "onResolved", listener: () => void) => () => void;
  navigate: (options: { href: string }) => Promise<unknown>;
}

/** The part of CARE's TanStack query client the handlers wait on. */
export interface PluginWrites {
  isMutating: () => number;
  getMutationCache: () => { subscribe: (listener: () => void) => () => void };
}

/** Longest wait for CARE's own post-submit navigation to settle. */
export const WAIT_FOR_EXIT_MS = 5000;

/** Longest wait for the writes in flight to finish. */
export const WAIT_FOR_WRITES_MS = 30000;

/**
 * Runs `run` once no write is in flight.
 *
 * A write's results can come back while a larger submit that contains it is
 * still running. The admission form creates the account and the encounter in
 * one batch, sends a second batch, and only then opens the encounter. Opening
 * a page before that submit ends would be overridden by its own navigation.
 */
export function afterWritesSettle(writes: PluginWrites, run: () => void): void {
  if (writes.isMutating() === 0) {
    run();
    return;
  }
  let settled = false;
  let unsubscribe: () => void = () => {};
  const finish = () => {
    if (settled) return;
    settled = true;
    unsubscribe();
    clearTimeout(timer);
    run();
  };
  const timer = setTimeout(finish, WAIT_FOR_WRITES_MS);
  unsubscribe = writes.getMutationCache().subscribe(() => {
    if (writes.isMutating() === 0) finish();
  });
}

/**
 * Runs `run` once the navigation in progress, if any, has settled.
 *
 * CARE leaves the fill page (for the encounter, or the page that opened the
 * form) inside the submit's own success handler, which runs before the
 * mutation cache tells its listeners about the success. A handler that
 * navigates at once would be overridden by that navigation. Waiting for it
 * also leaves the return page in history, so Back leads there.
 */
export function afterExit(router: PluginRouter, run: () => void): void {
  if (router.state.status !== "pending") {
    run();
    return;
  }
  let settled = false;
  let unsubscribe: () => void = () => {};
  const finish = () => {
    if (settled) return;
    settled = true;
    unsubscribe();
    clearTimeout(timer);
    run();
  };
  const timer = setTimeout(finish, WAIT_FOR_EXIT_MS);
  unsubscribe = router.subscribe("onResolved", finish);
}

/** Opens a CARE path once CARE's own navigation has settled. */
export function openAfterExit(router: PluginRouter, href: string): void {
  afterExit(router, () => {
    void router.navigate({ href });
  });
}

/** Whitespace, backslashes and control characters. */
function hasForbiddenCharacter(url: string): boolean {
  if (/[\s\\]/.test(url)) return true;
  for (let i = 0; i < url.length; i++) {
    const code = url.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/**
 * Whether `url` is a CARE path handlers may open: it starts with a single
 * `/`. Web addresses, `javascript:` and `//host` (which browsers treat as
 * another site) are refused: addresses come from server responses.
 */
export function isCarePath(url: unknown): url is string {
  return (
    typeof url === "string" &&
    url.startsWith("/") &&
    !url.startsWith("//") &&
    !hasForbiddenCharacter(url)
  );
}
