import { expect, test } from "@playwright/test";

const eventTypeTitle = "Звонок на 30 минут";
const guest = {
  name: "Гость E2E",
  email: "guest-e2e@example.com",
};

test("гость занимает свободный слот, а владелец видит запись в админке", async ({ page }) => {
  await test.step("гость открывает календарь и выбирает тип события", async () => {
    await page.goto("/booking");

    await expect(page.getByRole("heading", { level: 1, name: "Запись на звонок" })).toBeVisible();

    const eventTypeSelect = page.getByRole("combobox", { name: "Тип события" });
    await eventTypeSelect.click();
    await page.getByRole("option", { name: eventTypeTitle }).click();

    await expect(eventTypeSelect).toContainText(eventTypeTitle);

    // Панель доступности перезагружается при смене типа события.
    await expect(page.getByLabel("Загрузка свободных дней")).toBeHidden();
    await expect(page.getByRole("group", { name: "Дни окна записи" })).toBeVisible();
  });

  const freeDay = page
    .getByRole("group", { name: "Дни окна записи" })
    .locator("button:enabled")
    .first();
  const freeSlot = page
    .getByRole("group", { name: "Свободные слоты" })
    .locator("button:enabled")
    .first();
  let slotTime = "";

  await test.step("гость занимает свободный слот", async () => {
    await expect(freeDay).toBeVisible();
    await freeDay.click();

    await expect(freeSlot).toBeVisible();
    slotTime = (await freeSlot.innerText()).trim();
    await freeSlot.click();

    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText(eventTypeTitle);

    await sheet.getByLabel("Имя").fill(guest.name);
    await sheet.getByLabel("Email").fill(guest.email);
    await sheet.getByRole("button", { name: "Подтвердить запись" }).click();
  });

  await test.step("гость видит подтверждение записи", async () => {
    await expect(page.getByText("Запись подтверждена")).toBeVisible();
    await expect(page.getByText(eventTypeTitle, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(guest.name, { exact: false })).toBeVisible();
    await expect(page.getByText(slotTime).first()).toBeVisible();
  });

  await test.step("владелец видит запись в списке предстоящих", async () => {
    await page.goto("/admin");

    await expect(page.getByRole("heading", { level: 1, name: "Админка" })).toBeVisible();

    const feed = page.getByRole("region", { name: "Предстоящие записи" });
    await expect(feed).toContainText(guest.name);
    await expect(feed).toContainText(guest.email);
    await expect(feed).toContainText(eventTypeTitle);
    await expect(feed).toContainText(slotTime);
  });
});

test("на широком экране календарь дней остаётся сеткой двумя рядами по 7", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/booking");

  const calendar = page.getByRole("group", { name: "Дни окна записи" });
  await expect(calendar).toBeVisible();

  const dayButtons = calendar.getByRole("button");
  await expect(dayButtons).toHaveCount(14);

  const cards = await dayButtons.evaluateAll((buttons) =>
    buttons.map((button) => {
      const rect = button.getBoundingClientRect();

      return {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    }),
  );

  const rows = new Map<number, typeof cards>();
  for (const card of cards) {
    const row = rows.get(card.y) ?? [];
    row.push(card);
    rows.set(card.y, row);
  }

  // Два ряда по 7 карточек, второй ряд ниже первого.
  expect(rows.size).toBe(2);

  const [firstRow, secondRow] = [...rows.entries()]
    .sort(([topA], [topB]) => topA - topB)
    .map(([, row]) => row.sort((a, b) => a.x - b.x));

  expect(firstRow).toHaveLength(7);
  expect(secondRow).toHaveLength(7);

  // Карточки одинакового размера, колонки рядов совпадают.
  for (const [index, card] of firstRow.entries()) {
    expect(card.width).toBeGreaterThanOrEqual(48);
    expect(card.height).toBe(firstRow[0].height);
    expect(secondRow[index].width).toBe(card.width);
    expect(Math.abs(secondRow[index].x - card.x)).toBeLessThanOrEqual(1);
  }
});
