/**
 * Сессия владельца календаря: токен `"<expiryMs>.<hex>"`, где hex — HMAC-SHA256
 * от `owner-session:<expiryMs>` на ключе из пароля. Только Web Crypto,
 * чтобы код работал и в рантайме proxy, и в Node-рантайме RPC.
 */

export const SESSION_COOKIE_NAME = "owner_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const TOKEN_PATTERN = /^(\d+)\.([0-9a-f]{64})$/;

async function hmacHex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));

  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

/** Сравнение без раннего выхода: время ответа не зависит от позиции расхождения. */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let diff = 0;

  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }

  return diff === 0;
}

export async function createSessionToken(secret: string, now: Date = new Date()): Promise<string> {
  const expiryMs = now.getTime() + SESSION_TTL_MS;
  const signature = await hmacHex(secret, `owner-session:${expiryMs}`);

  return `${expiryMs}.${signature}`;
}

export async function verifySessionToken(
  token: string | undefined,
  secret: string | undefined,
  now: Date = new Date(),
): Promise<boolean> {
  if (!token || !secret) {
    return false;
  }

  const match = TOKEN_PATTERN.exec(token);

  if (!match) {
    return false;
  }

  const expiryMs = Number(match[1]);

  if (!Number.isSafeInteger(expiryMs) || expiryMs <= now.getTime()) {
    return false;
  }

  const expected = await hmacHex(secret, `owner-session:${expiryMs}`);

  return timingSafeEqual(match[2], expected);
}

export function readSessionCookie(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }

  for (const part of cookieHeader.split(";")) {
    const separatorIndex = part.indexOf("=");

    if (separatorIndex === -1) {
      continue;
    }

    if (part.slice(0, separatorIndex).trim() === SESSION_COOKIE_NAME) {
      return part.slice(separatorIndex + 1).trim();
    }
  }

  return undefined;
}

export async function isOwnerAuthenticated(
  cookieHeader: string | null,
  secret: string | undefined,
  now: Date = new Date(),
): Promise<boolean> {
  return verifySessionToken(readSessionCookie(cookieHeader), secret, now);
}
