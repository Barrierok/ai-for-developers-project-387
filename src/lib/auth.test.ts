import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSessionToken,
  isValidSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifyOwnerPassword,
} from "./auth";

describe("Доступ владельца календаря", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_PASSWORD", "секрет-владельца");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("принимает верный пароль и отклоняет неверный", () => {
    expect(verifyOwnerPassword("секрет-владельца")).toBe(true);
    expect(verifyOwnerPassword("секрет-владельца ")).toBe(false);
    expect(verifyOwnerPassword("другой")).toBe(false);
    expect(verifyOwnerPassword("")).toBe(false);
  });

  it("отклоняет любой пароль, если ADMIN_PASSWORD не задан или пуст", () => {
    vi.stubEnv("ADMIN_PASSWORD", undefined);
    expect(verifyOwnerPassword("секрет-владельца")).toBe(false);

    vi.stubEnv("ADMIN_PASSWORD", "");
    expect(verifyOwnerPassword("секрет-владельца")).toBe(false);
  });

  it("признаёт токен, выпущенный для текущего пароля", () => {
    const token = createSessionToken("секрет-владельца");

    expect(isValidSessionToken(token)).toBe(true);
  });

  it("не хранит пароль в токене открытым текстом", () => {
    const token = createSessionToken("секрет-владельца");

    expect(token).not.toContain("секрет-владельца");
    expect(token).toMatch(/^[0-9a-f]{64}$/);
  });

  it("отклоняет чужой, изменённый и отсутствующий токен", () => {
    const token = createSessionToken("секрет-владельца");

    expect(isValidSessionToken(undefined)).toBe(false);
    expect(isValidSessionToken("")).toBe(false);
    expect(isValidSessionToken(createSessionToken("другой пароль"))).toBe(false);
    expect(isValidSessionToken(token.slice(0, -2))).toBe(false);
  });

  it("отклоняет любой токен, если ADMIN_PASSWORD не задан", () => {
    const token = createSessionToken("секрет-владельца");
    vi.stubEnv("ADMIN_PASSWORD", undefined);

    expect(isValidSessionToken(token)).toBe(false);
  });

  it("отклоняет токен, выпущенный до смены пароля", () => {
    const token = createSessionToken("секрет-владельца");
    vi.stubEnv("ADMIN_PASSWORD", "новый пароль");

    expect(isValidSessionToken(token)).toBe(false);
  });

  it("задаёт защитные опции сессионной cookie", () => {
    expect(SESSION_COOKIE).toBe("admin_session");
    expect(sessionCookieOptions()).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  });
});
