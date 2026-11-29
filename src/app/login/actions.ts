"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifyOwnerPassword,
} from "@/lib/auth";

export type LoginState = {
  error: string | null;
};

export async function login(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const password = formData.get("password");

  if (typeof password !== "string" || password.length === 0) {
    return { error: "Введите пароль" };
  }

  if (!verifyOwnerPassword(password)) {
    return { error: "Неверный пароль" };
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, createSessionToken(password), sessionCookieOptions());

  return redirect("/admin");
}
