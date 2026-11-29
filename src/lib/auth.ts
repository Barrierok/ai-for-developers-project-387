import { createHash, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "admin_session";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function adminPassword(): string | undefined {
  const password = process.env.ADMIN_PASSWORD;

  // Пустая строка считается незаданным паролем: доступ закрыт для всех.
  return password ? password : undefined;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Сравнение хэшей постоянного времени: длина сторон не раскрывается. */
function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(digest(a), digest(b));
}

/**
 * Токен сессии владельца календаря. Детерминированный хэш пароля:
 * сырой пароль в cookie не хранится, а смена ADMIN_PASSWORD
 * инвалидирует все выданные сессии.
 */
export function createSessionToken(password: string): string {
  return digest(`calendar-owner-session:${password}`).toString("hex");
}

export function isValidSessionToken(token: string | undefined): boolean {
  const password = adminPassword();

  if (!token || !password) {
    return false;
  }

  return safeEqual(token, createSessionToken(password));
}

export function verifyOwnerPassword(candidate: string): boolean {
  const password = adminPassword();

  if (!password) {
    return false;
  }

  return safeEqual(candidate, password);
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  } as const;
}
