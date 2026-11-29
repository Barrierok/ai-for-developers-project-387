import type { Metadata } from "next";

import { LoginForm } from "@/components/login-form";

const title = "Вход";

export const metadata: Metadata = {
  title,
  description: "Вход владельца календаря в админку.",
};

export default function LoginPage() {
  return (
    <main className="flex-1">
      <section className="mx-auto flex w-full max-w-md flex-col gap-8 px-6 py-16 sm:py-20">
        <div className="flex flex-col gap-3">
          <h1 className="font-heading text-4xl font-extrabold tracking-tight uppercase sm:text-5xl">
            {title}
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Админка доступна владельцу календаря. Введите пароль, чтобы продолжить.
          </p>
        </div>

        <LoginForm />
      </section>
    </main>
  );
}
