// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isValidSessionToken, SESSION_COOKIE } from "@/lib/auth";

import { login } from "./actions";

const mocks = vi.hoisted(() => ({
  cookieSet: vi.fn<(name: string, value: string, options: Record<string, unknown>) => void>(),
  redirect: vi.fn<(path: string) => never>(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ set: mocks.cookieSet }),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

function formWith(password: string): FormData {
  const formData = new FormData();
  formData.set("password", password);

  return formData;
}

describe("Вход владельца календаря", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_PASSWORD", "секрет-владельца");
    mocks.cookieSet.mockClear();
    mocks.redirect.mockReset();
    mocks.redirect.mockImplementation((path: string) => {
      throw new Error(`NEXT_REDIRECT ${path}`);
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("требует пароль, если поле пустое", async () => {
    const state = await login({ error: null }, formWith(""));

    expect(state.error).toBe("Введите пароль");
    expect(mocks.cookieSet).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("отклоняет неверный пароль без установки cookie", async () => {
    const state = await login({ error: null }, formWith("неверный"));

    expect(state.error).toBe("Неверный пароль");
    expect(mocks.cookieSet).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("отклоняет любой пароль, если ADMIN_PASSWORD не задан", async () => {
    vi.stubEnv("ADMIN_PASSWORD", undefined);

    const state = await login({ error: null }, formWith("секрет-владельца"));

    expect(state.error).toBe("Неверный пароль");
    expect(mocks.cookieSet).not.toHaveBeenCalled();
  });

  it("ставит сессионную cookie и ведёт владельца в админку", async () => {
    await expect(login({ error: null }, formWith("секрет-владельца"))).rejects.toThrow(
      "NEXT_REDIRECT /admin",
    );

    expect(mocks.cookieSet).toHaveBeenCalledTimes(1);

    const [name, token, options] = mocks.cookieSet.mock.calls[0];

    expect(name).toBe(SESSION_COOKIE);
    expect(isValidSessionToken(token)).toBe(true);
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
  });
});
