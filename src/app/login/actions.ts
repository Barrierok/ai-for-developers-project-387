"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  createSessionToken,
  timingSafeEqual,
} from "@/server/auth";

export type LoginState = {
  error: string | null;
};

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const password = formData.get("password");
  const secret = process.env.ADMIN_PASSWORD;

  // Fail closed: без ADMIN_PASSWORD вход невозможен, cookie не ставится.
  // Constant-time сравнение, чтобы время ответа не выдавало префикс пароля.
  if (!secret || typeof password !== "string" || !timingSafeEqual(password, secret)) {
    return { error: "Неверный пароль" };
  }

  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, await createSessionToken(secret), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_MS / 1000,
    path: "/",
  });

  // redirect бросает NEXT_REDIRECT, поэтому return нужен только для consistent-return.
  return redirect("/admin");
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);

  redirect("/login");
}
