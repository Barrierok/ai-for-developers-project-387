import { describe, expect, it } from "vitest";

import { countPrAttempts } from "./opencode-budget.mjs";

describe("countPrAttempts", () => {
  it("суммирует общие и построчные запросы одного PR", () => {
    const runs = [
      { id: 1, display_title: "opencode PR #42", run_attempt: 1 },
      { id: 2, display_title: "opencode PR #42", run_attempt: 1 },
    ];

    expect(countPrAttempts(runs, "opencode PR #42", 2, 1)).toBe(2);
  });

  it("учитывает повторный запуск как новую попытку", () => {
    const runs = [
      { id: 1, display_title: "opencode PR #42", run_attempt: 1 },
      { id: 2, display_title: "opencode PR #42", run_attempt: 3 },
    ];

    expect(countPrAttempts(runs, "opencode PR #42", 2, 3)).toBe(4);
  });

  it("не считает другие PR и проигнорированные комментарии", () => {
    const runs = [
      { id: 1, display_title: "opencode PR #41", run_attempt: 2 },
      { id: 2, display_title: "opencode other #42", run_attempt: 1 },
      { id: 3, display_title: "opencode PR #42", run_attempt: 1 },
    ];

    expect(countPrAttempts(runs, "opencode PR #42", 3, 1)).toBe(1);
  });

  it("добавляет текущий run, пока он не появился в ответе API", () => {
    expect(countPrAttempts([], "opencode PR #42", 7, 2)).toBe(2);
  });

  it("не учитывает текущий run дважды после ответа API", () => {
    const runs = [{ id: 7, display_title: "opencode PR #42", run_attempt: 2 }];

    expect(countPrAttempts(runs, "opencode PR #42", 7, 2)).toBe(2);
  });
});
