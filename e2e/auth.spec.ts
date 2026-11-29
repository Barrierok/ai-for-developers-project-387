import { expect, test } from "@playwright/test";

import { e2eAdminPassword, loginAsOwner } from "./auth";

test("гость без сессии перенаправляется со страницы админки на вход", async ({ page }) => {
  await page.goto("/admin");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { level: 1, name: "Вход" })).toBeVisible();
});

test("неверный пароль не пускает, верный открывает админку владельца", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Пароль").fill("неверный пароль");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Неверный пароль" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Пароль").fill(e2eAdminPassword);
  await page.getByRole("button", { name: "Войти" }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { level: 1, name: "Админка" })).toBeVisible();
});

test("процедуры владельца без сессии перенаправляют на вход", async ({ request }) => {
  for (const path of ["/api/rpc/bookings/listUpcoming", "/api/rpc/eventTypes/create"]) {
    const response = await request.post(path, {
      data: { json: {} },
      maxRedirects: 0,
    });

    expect(response.status()).toBe(307);
    expect(response.headers()["location"]).toContain("/login");
  }
});

test("процедуры гостя остаются открытыми без сессии", async ({ request }) => {
  const response = await request.post("/api/rpc/eventTypes/list", {
    data: { json: {} },
  });

  expect(response.status()).toBe(200);
});

test("вошедший владелец видит админку и её процедуры", async ({ page }) => {
  await loginAsOwner(page);

  await expect(page.getByRole("heading", { level: 1, name: "Админка" })).toBeVisible();

  const response = await page.request.post("/api/rpc/bookings/listUpcoming", {
    data: { json: {} },
  });

  expect(response.status()).toBe(200);
});
