import { afterEach, describe, expect, it, vi } from "vitest";

import {
  WAIT_FOR_EXIT_MS,
  WAIT_FOR_WRITES_MS,
  afterWritesSettle,
  isCarePath,
  openAfterExit,
} from "@/lib/questionnaireActions/navigation";
import { fakeRouter } from "@/lib/questionnaireActions/test/fakeRouter";

const href = "/somewhere";

describe("openAfterExit", () => {
  afterEach(() => vi.useRealTimers());

  it("navigates at once when no navigation is pending", () => {
    const router = fakeRouter();
    openAfterExit(router, href);
    expect(router.navigate).toHaveBeenCalledExactlyOnceWith({ href });
    expect(router.subscribe).not.toHaveBeenCalled();
  });

  it("waits for a pending navigation to settle", () => {
    const router = fakeRouter();
    router.state.status = "pending";
    openAfterExit(router, href);
    expect(router.navigate).not.toHaveBeenCalled();
    router.resolve();
    expect(router.navigate).toHaveBeenCalledExactlyOnceWith({ href });
    expect(router.listenerCount()).toBe(0);
  });

  it("gives up waiting after a while and navigates anyway", () => {
    vi.useFakeTimers();
    const router = fakeRouter();
    router.state.status = "pending";
    openAfterExit(router, href);
    vi.advanceTimersByTime(WAIT_FOR_EXIT_MS - 1);
    expect(router.navigate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(router.navigate).toHaveBeenCalledTimes(1);
    // A late resolve does not navigate a second time.
    router.resolve();
    expect(router.navigate).toHaveBeenCalledTimes(1);
  });
});

/** A query client stand-in with `pending` writes in flight. */
function fakeWrites(pending: number) {
  const listeners = new Set<() => void>();
  return {
    pending,
    isMutating() {
      return this.pending;
    },
    getMutationCache: () => ({
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    }),
    settleOne() {
      this.pending -= 1;
      listeners.forEach((listener) => listener());
    },
    listenerCount: () => listeners.size,
  };
}

describe("afterWritesSettle", () => {
  afterEach(() => vi.useRealTimers());

  it("runs at once when no write is in flight", () => {
    const run = vi.fn();
    afterWritesSettle(fakeWrites(0), run);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("waits until every write in flight has finished", () => {
    const writes = fakeWrites(2);
    const run = vi.fn();
    afterWritesSettle(writes, run);
    writes.settleOne();
    expect(run).not.toHaveBeenCalled();
    writes.settleOne();
    expect(run).toHaveBeenCalledTimes(1);
    expect(writes.listenerCount()).toBe(0);
  });

  it("gives up waiting after a while and runs anyway, once", () => {
    vi.useFakeTimers();
    const writes = fakeWrites(1);
    const run = vi.fn();
    afterWritesSettle(writes, run);
    vi.advanceTimersByTime(WAIT_FOR_WRITES_MS);
    expect(run).toHaveBeenCalledTimes(1);
    writes.settleOne();
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe("isCarePath", () => {
  it("accepts CARE paths", () => {
    for (const url of ["/patients", "/", "/a/b?c=d#e"]) {
      expect(isCarePath(url)).toBe(true);
    }
  });

  it("refuses anything else", () => {
    for (const url of [
      undefined,
      null,
      3,
      "",
      "patients",
      "javascript:alert(1)",
      " javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "data:text/html,hi",
      "//evil.example",
      "/\\evil.example",
      "/a b",
      "/a\nb",
      "mailto:a@b.org",
      "https://",
      "https://example.org/a",
      "HTTP://example.org",
      "http://localhost:4000/patients",
      "www.example.org/a",
    ]) {
      expect(isCarePath(url)).toBe(false);
    }
  });
});
