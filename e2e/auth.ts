import type { Page } from "@playwright/test";

/**
 * Пароль e2e-сервера: playwright.config.ts передаёт его в `npm run start`
 * как ADMIN_PASSWORD. Это не секрет — база и сервер поднимаются заново.
 */
export const e2eAdminPassword = "e2e-admin-password";

/** Входит в админку через форму и ждёт перехода на страницу владельца. */
export async function loginAsOwner(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Пароль").fill(e2eAdminPassword);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL("/admin");
}
