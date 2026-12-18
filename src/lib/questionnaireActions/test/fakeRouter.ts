import { vi } from "vitest";

import type { PluginRouter } from "@/lib/questionnaireActions/navigation";

/** Stands in for CARE's TanStack router in tests. */
export function fakeRouter() {
  const listeners = new Set<() => void>();
  const router = {
    state: { status: "idle" as "idle" | "pending" },
    navigate: vi.fn(async (_options: { href: string }) => {}),
    subscribe: vi.fn((_event: "onResolved", listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }),
    /** The navigation in progress finished loading. */
    resolve() {
      router.state.status = "idle";
      listeners.forEach((listener) => listener());
    },
    listenerCount: () => listeners.size,
  };
  return router satisfies PluginRouter;
}

export type FakeRouter = ReturnType<typeof fakeRouter>;
