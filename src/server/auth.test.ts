import { describe, expect, it } from "vitest";

import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  createSessionToken,
  isOwnerAuthenticated,
  readSessionCookie,
  timingSafeEqual,
  verifySessionToken,
} from "./auth";

// Эталонные векторы посчитаны независимо (openssl dgst -sha256 -hmac):
// HMAC-SHA256(key = UTF-8 секрета, message = "owner-session:<expiryMs>").
const FIXED_EXPIRY_MS = 1_893_456_000_000;
const FIXED_NOW = new Date(FIXED_EXPIRY_MS - SESSION_TTL_MS);
const SECRET = "test-secret";
const VALID_TOKEN = `${FIXED_EXPIRY_MS}.3841981f030fae2bad206de747647a0bbd439552388f74bdf039c504dcc0de4f`;

describe("createSessionToken", () => {
  it("создаёт токен вида <expiryMs>.<hex> с HMAC-SHA256 подписью", async () => {
    const token = await createSessionToken(SECRET, FIXED_NOW);

    expect(token).toBe(VALID_TOKEN);
  });

  it("ставит срок жизни SESSION_TTL_MS от момента создания", async () => {
    const now = new Date("2026-11-30T12:00:00.000Z");
    const token = await createSessionToken(SECRET, now);

    const expiry = Number(token.split(".")[0]);
    expect(expiry - now.getTime()).toBe(SESSION_TTL_MS);
  });
});

describe("verifySessionToken", () => {
  it("принимает валидный токен", async () => {
    await expect(verifySessionToken(VALID_TOKEN, SECRET, FIXED_NOW)).resolves.toBe(true);
  });

  it("отклоняет токен с подделанной подписью", async () => {
    const tampered = `${FIXED_EXPIRY_MS}.3841981f030fae2bad206de747647a0bbd439552388f74bdf039c504dcc0de4e`;

    await expect(verifySessionToken(tampered, SECRET, FIXED_NOW)).resolves.toBe(false);
  });

  it("отклоняет токен, подписанный другим секретом", async () => {
    const foreign = `${FIXED_EXPIRY_MS}.b3f1febed26bd452898399d6146aa6e0b728ded02f4227caa0c17cd89d4be784`;

    await expect(verifySessionToken(foreign, SECRET, FIXED_NOW)).resolves.toBe(false);
  });

  it("отклоняет истёкший токен", async () => {
    const afterExpiry = new Date(FIXED_EXPIRY_MS);

    await expect(verifySessionToken(VALID_TOKEN, SECRET, afterExpiry)).resolves.toBe(false);
  });

  it("отклоняет любой токен без секрета (fail closed)", async () => {
    await expect(verifySessionToken(VALID_TOKEN, undefined, FIXED_NOW)).resolves.toBe(false);
    await expect(verifySessionToken(VALID_TOKEN, "", FIXED_NOW)).resolves.toBe(false);
  });

  it("отклоняет отсутствующий токен", async () => {
    await expect(verifySessionToken(undefined, SECRET, FIXED_NOW)).resolves.toBe(false);
    await expect(verifySessionToken("", SECRET, FIXED_NOW)).resolves.toBe(false);
  });

  it.each([
    "garbage",
    "123",
    ".",
    `${FIXED_EXPIRY_MS}.`,
    `.3841981f030fae2bad206de747647a0bbd439552388f74bdf039c504dcc0de4f`,
    "not-a-number.3841981f030fae2bad206de747647a0bbd439552388f74bdf039c504dcc0de4f",
    `${FIXED_EXPIRY_MS}.zz41981f030fae2bad206de747647a0bbd439552388f74bdf039c504dcc0de4f`,
    `${FIXED_EXPIRY_MS}.3841981f`,
    `${FIXED_EXPIRY_MS}.3841981f030fae2bad206de747647a0bbd439552388f74bdf039c504dcc0de4f.extra`,
  ])("отклоняет malformed токен %s", async (token) => {
    await expect(verifySessionToken(token, SECRET, FIXED_NOW)).resolves.toBe(false);
  });
});

describe("readSessionCookie", () => {
  it("читает значение cookie из заголовка Cookie", () => {
    const header = `theme=dark; ${SESSION_COOKIE_NAME}=${VALID_TOKEN}; other=1`;

    expect(readSessionCookie(header)).toBe(VALID_TOKEN);
  });

  it("возвращает undefined, когда cookie нет", () => {
    expect(readSessionCookie("theme=dark; other=1")).toBeUndefined();
    expect(readSessionCookie(null)).toBeUndefined();
    expect(readSessionCookie("")).toBeUndefined();
  });
});

describe("timingSafeEqual", () => {
  it("возвращает true для одинаковых строк", () => {
    expect(timingSafeEqual("owner-secret", "owner-secret")).toBe(true);
  });

  it("возвращает false для строк равной длины с расхождением", () => {
    expect(timingSafeEqual("owner-secret", "owner-secreT")).toBe(false);
    expect(timingSafeEqual("owner-secret", "pwner-secret")).toBe(false);
  });

  it("возвращает false для строк разной длины", () => {
    expect(timingSafeEqual("owner-secret", "owner-secret-longer")).toBe(false);
    expect(timingSafeEqual("owner-secret", "")).toBe(false);
  });
});

describe("isOwnerAuthenticated", () => {
  it("принимает заголовок с валидной cookie", async () => {
    const header = `${SESSION_COOKIE_NAME}=${VALID_TOKEN}`;

    await expect(isOwnerAuthenticated(header, SECRET, FIXED_NOW)).resolves.toBe(true);
  });

  it("отклоняет заголовок с подделанной cookie", async () => {
    const tampered = `${SESSION_COOKIE_NAME}=${FIXED_EXPIRY_MS}.0000000000000000000000000000000000000000000000000000000000000000`;

    await expect(isOwnerAuthenticated(tampered, SECRET, FIXED_NOW)).resolves.toBe(false);
  });

  it("отклоняет отсутствующий заголовок и отсутствующий секрет", async () => {
    await expect(isOwnerAuthenticated(null, SECRET, FIXED_NOW)).resolves.toBe(false);
    await expect(
      isOwnerAuthenticated(`${SESSION_COOKIE_NAME}=${VALID_TOKEN}`, undefined, FIXED_NOW),
    ).resolves.toBe(false);
  });
});
