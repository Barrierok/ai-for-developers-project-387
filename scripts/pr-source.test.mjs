import { describe, expect, it } from "vitest";

import { isFork } from "./pr-source.mjs";

describe("isFork", () => {
  it("не считает форком PR из того же репозитория", () => {
    expect(isFork("Barrierok/calendar", "Barrierok/calendar")).toBe(false);
  });

  it("считает форком PR из другого репозитория", () => {
    expect(isFork("someone/calendar", "Barrierok/calendar")).toBe(true);
  });

  it("сравнивает имена репозиториев без учёта регистра", () => {
    expect(isFork("Barrierok/Calendar", "barrierok/calendar")).toBe(false);
  });
});
