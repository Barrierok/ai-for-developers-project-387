import { expect, test, type Locator, type Page } from "@playwright/test";

import { scheduling } from "../src/lib/config";
import { formatPlaces } from "../src/lib/format";

const eventTypeTitle = "Звонок на 30 минут";
const guest = {
  name: "Гость E2E",
  email: "guest-e2e@example.com",
};
const adminPassword = process.env.ADMIN_PASSWORD ?? "e2e-owner-password";

const daysCalendar = (page: Page) => page.getByRole("group", { name: "Дни окна записи" });
const allCounterTexts = Array.from({ length: 100 }, (_, count) => formatPlaces(count));

const expectCountersReadable = async (calendar: Locator) => {
  // Единственный источник текста счётчика — formatPlaces (SPEC §7.1).
  const expectedCounters = new Set(allCounterTexts);

  const counters = await calendar.getByRole("button").evaluateAll((buttons) =>
    buttons.map((button) => {
      // Счётчик — последний span карточки, после подписи дня.
      const spans = button.querySelectorAll("span");
      const counter = spans[spans.length - 1];
      const counterRect = counter.getBoundingClientRect();
      const buttonRect = button.getBoundingClientRect();
      const lineHeight = Number.parseFloat(getComputedStyle(counter).lineHeight);

      return {
        text: counter.textContent?.trim() ?? "",
        singleLine: counterRect.height <= lineHeight + 2,
        insideButton:
          counterRect.left >= buttonRect.left - 1 && counterRect.right <= buttonRect.right + 1,
        // scrollWidth/scrollHeight больше клиентских — текст обрезан или скрыт.
        notClipped:
          counter.scrollWidth <= counter.clientWidth + 1 &&
          counter.scrollHeight <= counter.clientHeight + 1,
      };
    }),
  );

  expect(counters).toHaveLength(scheduling.windowDays);
  for (const counter of counters) {
    expect(expectedCounters.has(counter.text)).toBe(true);
    expect(counter.singleLine).toBe(true);
    expect(counter.insideButton).toBe(true);
    expect(counter.notClipped).toBe(true);
  }
};

const expectEveryCounterVariantFits = async (calendar: Locator) => {
  const { maxHeight, lineHeight } = await calendar
    .getByRole("button")
    .first()
    .evaluate((button, texts) => {
      const spans = button.querySelectorAll("span");
      const counter = spans[spans.length - 1];
      const original = counter.textContent ?? "";
      let maxCounterHeight = 0;

      for (const text of texts) {
        counter.textContent = text;
        maxCounterHeight = Math.max(maxCounterHeight, counter.getBoundingClientRect().height);
      }

      counter.textContent = original;

      return {
        maxHeight: maxCounterHeight,
        lineHeight: Number.parseFloat(getComputedStyle(counter).lineHeight),
      };
    }, allCounterTexts);

  expect(maxHeight).toBeLessThanOrEqual(lineHeight + 2);
};

const loginAsOwner = async (page: Page) => {
  await page.goto("/login");
  await page.getByLabel("Пароль").fill(adminPassword);
  await page.getByRole("button", { name: "Войти" }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { level: 1, name: "Админка" })).toBeVisible();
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

  await test.step("владелец входит по паролю", async () => {
    await loginAsOwner(page);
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

  await test.step("владелец создаёт тип события", async () => {
    await page.getByRole("button", { name: "Новый тип" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await dialog.getByLabel("Слаг").fill("call-e2e");
    await dialog.getByLabel("Название").fill("Звонок E2E");
    await dialog.getByRole("button", { name: "Создать тип события" }).click();

    await expect(dialog).toBeHidden();

    const createdType = page.getByRole("button", { name: /Звонок E2E/ });
    await expect(createdType).toBeVisible();
    await expect(createdType.getByText("Новый")).toBeVisible();
  });
});

test.describe("вход владельца", () => {
  test("без сессии /admin перенаправляет на /login", async ({ page }) => {
    await page.goto("/admin");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1, name: "Вход" })).toBeVisible();
  });

  test("неверный пароль показывает ошибку и не ставит cookie", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Пароль").fill("неверный-пароль");
    await page.getByRole("button", { name: "Войти" }).click();

    await expect(page).toHaveURL(/\/login$/);
    // На странице два role=alert: наша ошибка и route-announcer Next.js.
    await expect(page.getByRole("alert").filter({ hasText: "Неверный пароль" })).toBeVisible();

    const cookies = await page.context().cookies();
    expect(cookies.find((cookie) => cookie.name === "owner_session")).toBeUndefined();
  });

  test("вход ставит httpOnly-cookie на ~7 дней", async ({ page }) => {
    await loginAsOwner(page);

    const cookies = await page.context().cookies();
    const session = cookies.find((cookie) => cookie.name === "owner_session");

    expect(session).toBeDefined();
    expect(session?.httpOnly).toBe(true);

    const expectedExpiry = Date.now() / 1000 + 7 * 24 * 60 * 60;
    expect(Math.abs((session?.expires ?? 0) - expectedExpiry)).toBeLessThan(300);
  });

  test("подделанная cookie не открывает /admin", async ({ page }) => {
    await page.goto("/login");

    // Валидный по форме, но не по подписи токен: HMAC не сходится.
    const forgedExpiry = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const forgedToken = `${forgedExpiry}.${"0".repeat(64)}`;
    await page
      .context()
      .addCookies([{ name: "owner_session", value: forgedToken, url: new URL(page.url()).origin }]);

    await page.goto("/admin");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1, name: "Вход" })).toBeVisible();
  });

  test("выход очищает сессию, и /admin снова редиректит на /login", async ({ page }) => {
    await loginAsOwner(page);

    await page.getByRole("button", { name: "Выйти" }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1, name: "Вход" })).toBeVisible();

    await page.goto("/admin");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1, name: "Вход" })).toBeVisible();
  });
});

test("на широком экране календарь дней остаётся сеткой двумя рядами по 7", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/booking");

  const calendar = daysCalendar(page);
  await expect(calendar).toBeVisible();

  const dayButtons = calendar.getByRole("button");
  await expect(dayButtons).toHaveCount(scheduling.windowDays);

  // Координаты округлены до пикселя: карточки одного ряда делят y, колонки — x.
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

test.describe("календарь дней на экране 360px", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  const openCalendar = async (page: Page) => {
    await page.goto("/booking");

    const calendar = daysCalendar(page);
    await expect(calendar).toBeVisible();

    return calendar;
  };

  test("область нажатия каждой карточки дня — не уже 48px", async ({ page }) => {
    const calendar = await openCalendar(page);

    const widths = await calendar
      .getByRole("button")
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().width));

    expect(widths).toHaveLength(scheduling.windowDays);
    for (const width of widths) {
      // Округление до сотых — защита от субпиксельных дробей движка.
      expect(Math.round(width * 100) / 100).toBeGreaterThanOrEqual(48);
    }
  });

  test("все 14 дней достижимы горизонтальной прокруткой, последний нажимается", async ({
    page,
  }) => {
    const calendar = await openCalendar(page);

    const dayButtons = calendar.getByRole("button");
    await expect(dayButtons).toHaveCount(scheduling.windowDays);

    // Лента шире экрана и прокручивается горизонтально.
    const { clientWidth, scrollWidth } = await calendar.evaluate((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }));
    expect(scrollWidth).toBeGreaterThan(clientWidth);

    // Каждый день окна записи докручивается до видимой области.
    for (const dayButton of await dayButtons.all()) {
      await dayButton.scrollIntoViewIfNeeded();
      await expect(dayButton).toBeInViewport();
    }

    const lastDay = dayButtons.nth(scheduling.windowDays - 1);
    await lastDay.click();
    await expect(lastDay).toHaveAttribute("aria-pressed", "true");
  });

  test("каждая карточка показывает полный счётчик мест без усечения и переноса", async ({
    page,
  }) => {
    const calendar = await openCalendar(page);

    await expect(calendar.getByRole("button")).toHaveCount(scheduling.windowDays);
    await expectCountersReadable(calendar);
  });
});

test.describe("календарь ниже порога сетки", () => {
  test.use({ viewport: { width: 420, height: 800 } });

  test("на 420px счётчик каждой карточки остаётся в одну строку", async ({ page }) => {
    await page.goto("/booking");

    const calendar = daysCalendar(page);
    await expect(calendar).toBeVisible();

    await expectCountersReadable(calendar);
  });
});

test.describe("календарь на границе сетки", () => {
  test("на 517px остаётся лентой", async ({ page }) => {
    await page.setViewportSize({ width: 517, height: 800 });
    await page.goto("/booking");

    const calendar = daysCalendar(page);
    await expect(calendar).toBeVisible();

    const rows = await calendar
      .getByRole("button")
      .evaluateAll(
        (buttons) =>
          new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().y))).size,
      );
    expect(rows).toBe(1);

    await expectCountersReadable(calendar);
  });

  test("на 518px становится сеткой и вмещает все варианты счётчика", async ({ page }) => {
    await page.setViewportSize({ width: 518, height: 800 });
    await page.goto("/booking");

    const calendar = daysCalendar(page);
    await expect(calendar).toBeVisible();

    const rows = await calendar
      .getByRole("button")
      .evaluateAll(
        (buttons) =>
          new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().y))).size,
      );
    expect(rows).toBe(2);

    await expectCountersReadable(calendar);
    await expectEveryCounterVariantFits(calendar);
  });
});
