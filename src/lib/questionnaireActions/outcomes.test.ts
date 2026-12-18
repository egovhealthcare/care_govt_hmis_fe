import { describe, expect, it } from "vitest";

import { collectOutcomes, isUuid } from "@/lib/questionnaireActions/outcomes";

const outcome = (slug: string, results: unknown = {}) => ({
  slug,
  instruction_type: "NOTIFY",
  results,
});

describe("collectOutcomes", () => {
  it("reads a batch submit response in order", () => {
    const data = {
      results: [
        { reference_id: "response", status_code: 200, data: { _actions: [outcome("a")] } },
        { reference_id: "questionnaire", status_code: 200, data: { _actions: [outcome("b"), outcome("c")] } },
      ],
    };
    expect(collectOutcomes(data).map((o) => o.slug)).toEqual(["a", "b", "c"]);
  });

  it("reads a plain response and flattens nested lists", () => {
    expect(collectOutcomes({ _actions: [outcome("a")] })).toHaveLength(1);
    expect(collectOutcomes({ _actions: [[outcome("a"), outcome("b")]] })).toHaveLength(2);
  });

  it("ignores anything that is not an outcome", () => {
    for (const data of [undefined, null, "text", 3, {}, { _actions: {} }, { results: "x" }]) {
      expect(collectOutcomes(data)).toEqual([]);
    }
    expect(collectOutcomes({ _actions: [null, "x", { slug: 1 }, { slug: "a" }] })).toEqual([]);
  });
});

describe("isUuid", () => {
  it("accepts only UUIDs", () => {
    expect(isUuid("8c5d2b1e-2f0a-4a8e-9d3b-1c2d3e4f5a6b")).toBe(true);
    for (const value of ["../x", "abc", "8c5d2b1e-2f0a-4a8e-9d3b-1c2d3e4f5a6b/x", 1, null]) {
      expect(isUuid(value)).toBe(false);
    }
  });
});
