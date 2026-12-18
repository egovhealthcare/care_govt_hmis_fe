import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  REDIRECT_SLUG,
  findRedirect,
  redirectHandler,
  redirectPath,
} from "@/lib/questionnaireActions/handlers/redirect";
import {
  installOutcomeListener,
  resetOutcomeListener,
  setPluginRouter,
} from "@/lib/questionnaireActions/outcomeListener";
import { type FakeRouter, fakeRouter } from "@/lib/questionnaireActions/test/fakeRouter";

const facility = "8c5d2b1e-2f0a-4a8e-9d3b-1c2d3e4f5a6b";
const patient = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const encounter = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";
const questionnaireId = "3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f";

const base = { performed: true, patient, encounter, facility, questionnaire: null, template: null, page: null };
const encounterPath = `/facility/${facility}/patient/${patient}/encounter/${encounter}`;
const patientPath = `/facility/${facility}/patient/${patient}`;

const toQuestionnaire = (subject_type = "encounter", extra = {}) => ({
  ...base,
  destination: "questionnaire",
  questionnaire: { id: questionnaireId, slug: "follow-up", title: "Follow-up", subject_type },
  message: "Opening “Follow-up”",
  ...extra,
});
const toReport = (subject = "encounter", slug = "discharge-summary") => ({
  ...base,
  destination: "report",
  template: { id: questionnaireId, slug, name: "Discharge summary", subject },
  message: "Opening “Discharge summary”",
});
const toPage = (destination: string, page: string) => ({
  ...base,
  destination,
  page,
  message: "Opening",
});

const outcome = (results: unknown) => ({ slug: REDIRECT_SLUG, instruction_type: "REDIRECT", results });

describe("redirectPath", () => {
  it("opens questionnaires on CARE's fill pages", () => {
    expect(redirectPath(toQuestionnaire())).toBe(`${encounterPath}/questionnaire/${questionnaireId}`);
    expect(redirectPath(toQuestionnaire("patient"))).toBe(`${patientPath}/questionnaire/${questionnaireId}`);
    expect(redirectPath(toQuestionnaire("patient", { encounter: null, facility: null }))).toBe(
      `/patient/${patient}/questionnaire/${questionnaireId}`,
    );
  });

  it("opens reports for the encounter or the patient", () => {
    expect(redirectPath(toReport())).toBe(`${encounterPath}/report/template/discharge-summary`);
    expect(redirectPath(toReport("patient"))).toBe(`${patientPath}/report/template/discharge-summary`);
  });

  it("opens patient and encounter tabs", () => {
    expect(redirectPath(toPage("patient", "accounts"))).toBe(`${patientPath}/accounts`);
    expect(redirectPath(toPage("encounter", "medicines"))).toBe(`${encounterPath}/medicines`);
  });

  it("opens nothing when the backend did not perform the redirect", () => {
    for (const results of [
      { performed: false, destination: "questionnaire", message: "The next questionnaire is no longer available" },
      null,
      "x",
      { ...toQuestionnaire(), performed: "yes" },
    ]) {
      expect(redirectPath(results)).toBeNull();
    }
  });

  it("opens nothing it cannot build a CARE path for", () => {
    for (const results of [
      toQuestionnaire("encounter", { encounter: null }),
      toQuestionnaire("location"),
      toReport("account"),
      toReport("patient", "../../admin"),
      { ...toReport(), facility: null },
      toPage("patient", "admin"),
      toPage("encounter", "../settings"),
      { ...toPage("patient", "updates"), facility: null },
      { ...toPage("encounter", "updates"), encounter: null },
      { ...toPage("unknown", "updates") },
    ]) {
      expect(redirectPath(results)).toBeNull();
    }
  });

  it("refuses ids that are not UUIDs, so a response cannot steer the URL", () => {
    for (const unsafe of ["../../admin", "abc", "https://example.com", `${encounter}/x`]) {
      expect(redirectPath({ ...toPage("encounter", "updates"), encounter: unsafe })).toBeNull();
      expect(redirectPath({ ...toPage("patient", "updates"), patient: unsafe })).toBeNull();
      expect(redirectPath(toQuestionnaire("encounter", { questionnaire: { id: unsafe, subject_type: "encounter" } }))).toBeNull();
    }
  });
});

describe("findRedirect", () => {
  it("takes the first redirect that can be opened", () => {
    expect(
      findRedirect([
        { ...outcome(toPage("patient", "files")), slug: "another" },
        outcome({ performed: false, message: "No" }),
        outcome(toPage("encounter", "notes")),
        outcome(toPage("patient", "files")),
      ]),
    ).toBe(`${encounterPath}/notes`);
    expect(findRedirect([{ ...outcome(toPage("patient", "files")), instruction_type: "NOTIFY" }])).toBeNull();
    expect(findRedirect([])).toBeNull();
  });
});

describe("redirect, through the listener", () => {
  let queryClient: QueryClient;
  let router: FakeRouter;

  afterEach(() => {
    resetOutcomeListener();
    queryClient?.clear();
  });

  /** Submits like CARE's fill page: real query client, and the page leaves
   *  (router goes pending) inside the mutation's own onSuccess. */
  async function submit(response: unknown) {
    await new MutationObserver(queryClient, {
      mutationFn: async () => response,
      onSuccess: () => {
        router.state.status = "pending";
      },
    }).mutate();
  }

  it("opens the page once CARE's own exit navigation settles", async () => {
    queryClient = new QueryClient();
    router = fakeRouter();
    setPluginRouter(router);
    installOutcomeListener(queryClient, [redirectHandler]);

    await submit({
      results: [{ reference_id: "questionnaire", status_code: 200, data: { _actions: [outcome(toQuestionnaire())] } }],
    });
    // The listener heard about the success while CARE was still leaving the
    // fill page, so it waits instead of racing that navigation.
    await vi.waitFor(() => expect(router.listenerCount()).toBe(1));
    expect(router.navigate).not.toHaveBeenCalled();

    router.resolve();
    expect(router.navigate).toHaveBeenCalledExactlyOnceWith({
      href: `${encounterPath}/questionnaire/${questionnaireId}`,
    });
  });
});
