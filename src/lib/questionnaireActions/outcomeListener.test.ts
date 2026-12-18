import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HANDLERS } from "@/lib/questionnaireActions/handlers";
import type { HandlerContext, OutcomeHandler } from "@/lib/questionnaireActions/handlers/types";
import {
  dispatchOutcomes,
  installOutcomeListener,
  resetOutcomeListener,
  setPluginRouter,
} from "@/lib/questionnaireActions/outcomeListener";
import { type FakeRouter, fakeRouter } from "@/lib/questionnaireActions/test/fakeRouter";

const outcome = (slug: string, n = 0) => ({
  slug,
  instruction_type: "NOTIFY",
  results: { n },
});

const batch = (...actions: unknown[]) => ({
  results: [{ reference_id: "questionnaire", status_code: 200, data: { _actions: actions } }],
});

const spyHandler = (slug: string): OutcomeHandler & { handle: ReturnType<typeof vi.fn> } => ({
  slug,
  handle: vi.fn(),
});

/** A handler that opens `url` for its slug. */
const opener = (slug: string, url: string, calls: string[] = []): OutcomeHandler => ({
  slug,
  handle: (_outcomes, { openPage }) => {
    calls.push(slug);
    openPage(url);
  },
});

describe("dispatchOutcomes", () => {
  let router: FakeRouter;
  let env: { router: FakeRouter; queryClient: QueryClient };

  beforeEach(() => {
    router = fakeRouter();
    env = { router, queryClient: new QueryClient() };
  });

  it("calls each handler once with all of its outcomes, in order", () => {
    const a = spyHandler("a");
    const b = spyHandler("b");
    dispatchOutcomes(batch(outcome("a", 1), outcome("b"), outcome("a", 2)), [a, b], env);
    expect(a.handle).toHaveBeenCalledExactlyOnceWith(
      [outcome("a", 1), outcome("a", 2)],
      expect.objectContaining({ router, queryClient: env.queryClient }),
    );
    expect(b.handle).toHaveBeenCalledExactlyOnceWith([outcome("b")], expect.anything());
  });

  it("calls handlers in the order their actions ran, not the list order", () => {
    const calls: string[] = [];
    const a = opener("a", "/a", calls);
    const b = opener("b", "/b", calls);
    dispatchOutcomes(batch(outcome("b"), outcome("a")), [a, b], env);
    expect(calls).toEqual(["b", "a"]);
  });

  it("skips handlers with no outcomes and leaves unclaimed outcomes alone", () => {
    const a = spyHandler("a");
    dispatchOutcomes(batch(outcome("show_message")), [a], env);
    dispatchOutcomes({ results: [] }, [a], env);
    expect(a.handle).not.toHaveBeenCalled();
  });

  it("keeps going when a handler throws", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken: OutcomeHandler = {
      slug: "a",
      handle: () => {
        throw new Error("boom");
      },
    };
    const b = spyHandler("b");
    dispatchOutcomes(batch(outcome("a"), outcome("b")), [broken, b], env);
    expect(b.handle).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });

  describe("openPage", () => {
    it("opens only the first page of a write, from the first action that ran", () => {
      dispatchOutcomes(
        batch(outcome("b"), outcome("a")),
        [opener("a", "/from-a"), opener("b", "/from-b")],
        env,
      );
      expect(router.navigate).toHaveBeenCalledExactlyOnceWith({ href: "/from-b" });
    });

    it("lets the next write open a page again", () => {
      const handlers = [opener("a", "/a")];
      dispatchOutcomes(batch(outcome("a")), handlers, env);
      dispatchOutcomes(batch(outcome("a")), handlers, env);
      expect(router.navigate).toHaveBeenCalledTimes(2);
    });

    it("refuses what is not a page, and does not use up the write's one page", () => {
      let results: boolean[] = [];
      const handler: OutcomeHandler = {
        slug: "a",
        handle: (_outcomes, { openPage }) => {
          results = ["javascript:alert(1)", "https://example.org/x", "//evil.example", "/ok"].map(openPage);
        },
      };
      dispatchOutcomes(batch(outcome("a")), [handler], env);
      expect(results).toEqual([false, false, false, true]);
      expect(router.navigate).toHaveBeenCalledExactlyOnceWith({ href: "/ok" });
    });

    it("waits for CARE to leave the submitted form", () => {
      router.state.status = "pending";
      let accepted: boolean | undefined;
      const handler: OutcomeHandler = {
        slug: "a",
        handle: (_outcomes, context: HandlerContext) => {
          accepted = context.openPage("/next");
        },
      };
      dispatchOutcomes(batch(outcome("a")), [handler], env);
      expect(accepted).toBe(true);
      expect(router.navigate).not.toHaveBeenCalled();
      router.resolve();
      expect(router.navigate).toHaveBeenCalledExactlyOnceWith({ href: "/next" });
    });
  });
});

describe("HANDLERS", () => {
  it("has one handler per slug", () => {
    const slugs = HANDLERS.map((handler) => handler.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe("installOutcomeListener", () => {
  let queryClient: QueryClient;
  let router: FakeRouter;
  let handler: ReturnType<typeof spyHandler>;

  beforeEach(() => {
    queryClient = new QueryClient();
    router = fakeRouter();
    handler = spyHandler("a");
    setPluginRouter(router);
    installOutcomeListener(queryClient, [handler]);
  });

  afterEach(() => {
    resetOutcomeListener();
    queryClient.clear();
  });

  const write = (response: unknown) =>
    new MutationObserver(queryClient, { mutationFn: async () => response }).mutate();

  it("runs handlers for successful writes with CARE's router and client", async () => {
    await write(batch(outcome("a")));
    await vi.waitFor(() => expect(handler.handle).toHaveBeenCalledTimes(1));
    expect(handler.handle).toHaveBeenCalledWith(
      [outcome("a")],
      expect.objectContaining({ router, queryClient }),
    );
  });

  it("ignores failed writes", async () => {
    await new MutationObserver(queryClient, {
      mutationFn: async () => {
        throw new Error("Bad request");
      },
    })
      .mutate()
      .catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handler.handle).not.toHaveBeenCalled();
  });

  it("opens a page only once the submit containing the write has finished", async () => {
    resetOutcomeListener();
    setPluginRouter(router);
    installOutcomeListener(queryClient, [opener("a", "/account")]);
    let finishSubmit = () => {};
    // Like the admission form: a batch inside a larger submit, which sends
    // more requests before it ends.
    const submit = new MutationObserver(queryClient, {
      mutationFn: async () => {
        await write(batch(outcome("a")));
        await new Promise<void>((resolve) => {
          finishSubmit = resolve;
        });
        return {};
      },
    }).mutate();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(router.navigate).not.toHaveBeenCalled();
    finishSubmit();
    await submit;
    await vi.waitFor(() => expect(router.navigate).toHaveBeenCalledExactlyOnceWith({ href: "/account" }));
  });

  it("subscribes only once however often the fill page mounts", async () => {
    installOutcomeListener(queryClient, [handler]);
    installOutcomeListener(queryClient, [handler]);
    await write(batch(outcome("a")));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(handler.handle).toHaveBeenCalledTimes(1);
  });
});
