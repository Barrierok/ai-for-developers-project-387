// @vitest-environment node

import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SESSION_COOKIE_NAME, createSessionToken } from "@/server/auth";

import { proxy } from "./proxy";

const SECRET = "proxy-secret";

function adminRequest(token?: string): NextRequest {
  return new NextRequest("http://localhost/admin", {
    headers: token ? { cookie: `${SESSION_COOKIE_NAME}=${token}` } : undefined,
  });
}

describe("proxy", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("перенаправляет на /login без cookie", async () => {
    vi.stubEnv("ADMIN_PASSWORD", SECRET);

    const response = await proxy(adminRequest());

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/login");
  });

  it("пропускает запрос с валидной cookie", async () => {
    vi.stubEnv("ADMIN_PASSWORD", SECRET);
    const token = await createSessionToken(SECRET);

    const response = await proxy(adminRequest(token));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("location")).toBeNull();
  });

  it("fail closed: без ADMIN_PASSWORD отклоняет даже валидную cookie", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "");
    const token = await createSessionToken(SECRET);

    const response = await proxy(adminRequest(token));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/login");
  });
});
