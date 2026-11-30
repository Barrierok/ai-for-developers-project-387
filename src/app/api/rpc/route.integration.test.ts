import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb } from "@/db";
import { eventTypes } from "@/db/schema";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/server/auth";
import { createServerClient } from "@/server/client";
import {
  createTestDb,
  createTestPool,
  hasTestDatabase,
  testDatabaseUrl,
} from "@/test-utils/global-setup";

import { GET, POST } from "./[[...rest]]/route";

const pool = hasTestDatabase ? createTestPool() : undefined;
const db = pool ? createTestDb(pool) : undefined;
const originalUrl = process.env.DATABASE_URL;

describe.skipIf(!testDatabaseUrl)("RPC route", () => {
  beforeAll(() => {
    process.env.DATABASE_URL = testDatabaseUrl;
  });

  beforeEach(async () => {
    await pool!.query("truncate bookings, event_types restart identity cascade");
    await db!.insert(eventTypes).values({
      id: "call-30",
      title: "Звонок на 30 минут",
      durationMinutes: 30,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  afterAll(async () => {
    await closeDb();
    await pool?.end();
    process.env.DATABASE_URL = originalUrl;
  });

  it("отвечает на POST со списком типов и запрещает кеширование", async () => {
    const response = await POST(
      new Request("http://localhost/api/rpc/eventTypes/list", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ json: {} }),
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const json: unknown = await response.json();
    expect(json).toMatchObject({ json: [{ id: "call-30" }] });
  });

  it("отвечает 404 на неизвестный путь", async () => {
    const response = await GET(new Request("http://localhost/api/rpc/unknown"));

    expect(response.status).toBe(404);
  });

  it("отвечает 401 на bookings.listUpcoming без cookie", async () => {
    const response = await POST(
      new Request("http://localhost/api/rpc/bookings/listUpcoming", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ json: {} }),
      }),
    );

    expect(response.status).toBe(401);

    const json: unknown = await response.json();
    expect(json).toMatchObject({ json: { code: "UNAUTHORIZED" } });
  });

  it("отвечает 200 на bookings.listUpcoming с валидной cookie", async () => {
    const secret = "route-integration-secret";
    vi.stubEnv("ADMIN_PASSWORD", secret);
    const token = await createSessionToken(secret);

    const response = await POST(
      new Request("http://localhost/api/rpc/bookings/listUpcoming", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
        body: JSON.stringify({ json: {} }),
      }),
    );

    expect(response.status).toBe(200);

    const json: unknown = await response.json();
    expect(json).toMatchObject({ json: [] });
  });

  it("отвечает 401 всем без ADMIN_PASSWORD, даже с подписанной cookie", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "");
    const token = await createSessionToken("любой-секрет");

    const response = await POST(
      new Request("http://localhost/api/rpc/bookings/listUpcoming", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
        body: JSON.stringify({ json: {} }),
      }),
    );

    expect(response.status).toBe(401);

    const json: unknown = await response.json();
    expect(json).toMatchObject({ json: { code: "UNAUTHORIZED" } });
  });

  it("отвечает 401 на eventTypes.create без cookie", async () => {
    const response = await POST(
      new Request("http://localhost/api/rpc/eventTypes/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          json: { id: "call-45", title: "Звонок на 45 минут", durationMinutes: 45 },
        }),
      }),
    );

    expect(response.status).toBe(401);

    const json: unknown = await response.json();
    expect(json).toMatchObject({ json: { code: "UNAUTHORIZED" } });
  });

  it("отвечает 200 на eventTypes.create с валидной cookie", async () => {
    const secret = "route-integration-secret";
    vi.stubEnv("ADMIN_PASSWORD", secret);
    const token = await createSessionToken(secret);

    const response = await POST(
      new Request("http://localhost/api/rpc/eventTypes/create", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
        body: JSON.stringify({
          json: { id: "call-45", title: "Звонок на 45 минут", durationMinutes: 45 },
        }),
      }),
    );

    expect(response.status).toBe(200);

    const json: unknown = await response.json();
    expect(json).toMatchObject({ json: { id: "call-45" } });
  });

  it("createServerClient вызывает роутер в процессе", async () => {
    const types = await createServerClient().eventTypes.list();

    expect(types.map(({ id }) => id)).toEqual(["call-30"]);
  });

  it("createServerClient без owner не вызывает защищённые процедуры", async () => {
    await expect(createServerClient().bookings.listUpcoming()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("createServerClient с owner вызывает защищённые процедуры", async () => {
    const bookings = await createServerClient({ owner: true }).bookings.listUpcoming();

    expect(bookings).toEqual([]);
  });
});
