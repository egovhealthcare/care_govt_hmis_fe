import { describe, expect, it, vi } from "vitest";

import {
  REDIRECT_TO_QUESTIONNAIRE_SLUG,
  questionnairePath,
  redirectToQuestionnaireHandler,
} from "@/lib/questionnaireActions/handlers/redirectToQuestionnaire";

const facility = "8c5d2b1e-2f0a-4a8e-9d3b-1c2d3e4f5a6b";
const patient = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const encounter = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";
const questionnaireId = "3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f";
const encounterPath = `/facility/${facility}/patient/${patient}/encounter/${encounter}`;

const results = (subject_type = "encounter", extra = {}) => ({
  performed: true,
  patient,
  encounter,
  facility,
  questionnaire: { id: questionnaireId, slug: "follow-up", title: "Follow-up", subject_type },
  message: "Opening “Follow-up”",
  ...extra,
});
const outcome = (value: unknown) => ({
  slug: REDIRECT_TO_QUESTIONNAIRE_SLUG,
  instruction_type: "REDIRECT",
  results: value,
});

describe("questionnairePath", () => {
  it("opens questionnaires on CARE's fill pages", () => {
    expect(questionnairePath(results())).toBe(`${encounterPath}/questionnaire/${questionnaireId}`);
    expect(questionnairePath(results("patient"))).toBe(
      `/facility/${facility}/patient/${patient}/questionnaire/${questionnaireId}`,
    );
    expect(questionnairePath(results("patient", { encounter: null, facility: null }))).toBe(
      `/patient/${patient}/questionnaire/${questionnaireId}`,
    );
  });

  it("opens nothing when the backend did not perform the redirect", () => {
    for (const value of [
      { performed: false, message: "The next questionnaire is no longer available" },
      null,
      "x",
      results("encounter", { performed: "yes" }),
    ]) {
      expect(questionnairePath(value)).toBeNull();
    }
  });

  it("opens nothing it cannot build a CARE path for", () => {
    for (const value of [
      results("encounter", { encounter: null }),
      results("encounter", { facility: null }),
      results("location"),
      results("encounter", { questionnaire: null }),
    ]) {
      expect(questionnairePath(value)).toBeNull();
    }
  });

  it("refuses ids that are not UUIDs, so a response cannot steer the URL", () => {
    for (const unsafe of ["../../admin", "abc", "https://example.com", `${encounter}/x`]) {
      expect(questionnairePath(results("encounter", { encounter: unsafe }))).toBeNull();
      expect(questionnairePath(results("encounter", { patient: unsafe }))).toBeNull();
      expect(questionnairePath(results("encounter", { facility: unsafe }))).toBeNull();
      expect(
        questionnairePath(results("encounter", { questionnaire: { id: unsafe, subject_type: "encounter" } })),
      ).toBeNull();
    }
  });
});

describe("redirectToQuestionnaireHandler", () => {
  it("opens the first questionnaire that can be opened", () => {
    const openPage = vi.fn(() => true);
    redirectToQuestionnaireHandler.handle(
      [
        outcome({ performed: false, message: "No" }),
        { ...outcome(results("patient")), instruction_type: "NOTIFY" },
        outcome(results()),
        outcome(results("patient")),
      ],
      { openPage } as never,
    );
    expect(openPage).toHaveBeenCalledExactlyOnceWith(`${encounterPath}/questionnaire/${questionnaireId}`);
  });

  it("opens nothing when no outcome can be opened", () => {
    const openPage = vi.fn(() => true);
    redirectToQuestionnaireHandler.handle([outcome({ performed: false, message: "No" })], {
      openPage,
    } as never);
    expect(openPage).not.toHaveBeenCalled();
  });
});
