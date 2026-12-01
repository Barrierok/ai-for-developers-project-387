import { readFile } from "node:fs/promises";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SESSION_COOKIE_NAME, SESSION_TTL_MS, verifySessionToken } from "@/server/auth";

import { login, logout } from "./actions";

type CookieSet = (name: string, value: string, options: Record<string, unknown>) => void;

const { cookieStore, redirectMock } = vi.hoisted(() => ({
  cookieStore: {
    set: vi.fn<CookieSet>(),
    delete: vi.fn<(name: string) => void>(),
  },
  // Настоящий redirect бросает NEXT_REDIRECT — мок повторяет контракт.
  redirectMock: vi.fn<(url: string) => never>((url) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn<() => Promise<typeof cookieStore>>(async () => cookieStore),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

function passwordForm(password: string): FormData {
  const formData = new FormData();
  formData.set("password", password);

  return formData;
}

describe("login", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_PASSWORD", "owner-secret");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("ставит httpOnly-cookie на ~7 дней и ведёт на /admin при верном пароле", async () => {
    await expect(login({ error: null }, passwordForm("owner-secret"))).rejects.toThrow(
      "NEXT_REDIRECT:/admin",
    );

    expect(cookieStore.set).toHaveBeenCalledWith(SESSION_COOKIE_NAME, expect.any(String), {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      maxAge: SESSION_TTL_MS / 1000,
      path: "/",
    });

    const token = cookieStore.set.mock.calls[0][1];
    await expect(verifySessionToken(token, "owner-secret")).resolves.toBe(true);
  });

  it("возвращает ошибку и не ставит cookie при неверном пароле", async () => {
    await expect(login({ error: null }, passwordForm("чужой"))).resolves.toEqual({
      error: "Неверный пароль",
    });

    expect(cookieStore.set).not.toHaveBeenCalled();
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("fail closed: без ADMIN_PASSWORD вход невозможен даже с пустым паролем", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "");

    await expect(login({ error: null }, passwordForm(""))).resolves.toEqual({
      error: "Неверный пароль",
    });

    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("сравнивает пароль constant-time: timingSafeEqual, без обычных !==/===", async () => {
    const source = await readFile("src/app/login/actions.ts", "utf8");

    expect(source).toMatch(/timingSafeEqual\(\s*password,\s*secret\s*\)/);

    const equalityLines = source
      .split("\n")
      .filter((line) => /\bpassword\b/.test(line) && /(?:!==|===|==|!=)/.test(line));

    expect(equalityLines).toEqual([expect.stringMatching(/typeof password !== "string"/)]);
  });
});

describe("logout", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("очищает cookie и ведёт на /login", async () => {
    await expect(logout()).rejects.toThrow("NEXT_REDIRECT:/login");

    expect(cookieStore.delete).toHaveBeenCalledWith(SESSION_COOKIE_NAME);
  });
});
