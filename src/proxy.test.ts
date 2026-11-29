// @vitest-environment node
import { getRedirectUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSessionToken, SESSION_COOKIE } from "@/lib/auth";

import { config, proxy } from "./proxy";

function requestFor(path: string, token?: string): NextRequest {
  return new NextRequest(new URL(path, "http://localhost"), {
    headers: token ? { cookie: `${SESSION_COOKIE}=${token}` } : {},
  });
}

describe("Proxy доступа владельца календаря", () => {
  beforeEach(() => {
    vi.stubEnv("ADMIN_PASSWORD", "секрет-владельца");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("перенаправляет гостя со страницы админки на вход", () => {
    const response = proxy(requestFor("/admin"));

    expect(getRedirectUrl(response)).toBe("http://localhost/login");
  });

  it("перенаправляет гостя с процедур владельца на вход", () => {
    for (const path of ["/api/rpc/bookings/listUpcoming", "/api/rpc/eventTypes/create"]) {
      const response = proxy(requestFor(path));

      expect(getRedirectUrl(response)).toBe("http://localhost/login");
    }
  });

  it("перенаправляет на вход при чужом или изменённом токене", () => {
    const forged = requestFor("/admin", createSessionToken("чужой пароль"));
    const tampered = requestFor("/admin", `${createSessionToken("секрет-владельца")}ff`);

    expect(getRedirectUrl(proxy(forged))).toBe("http://localhost/login");
    expect(getRedirectUrl(proxy(tampered))).toBe("http://localhost/login");
  });

  it("перенаправляет на вход, если ADMIN_PASSWORD не задан", () => {
    const token = createSessionToken("секрет-владельца");
    vi.stubEnv("ADMIN_PASSWORD", undefined);

    expect(getRedirectUrl(proxy(requestFor("/admin", token)))).toBe("http://localhost/login");
  });

  it("пропускает владельца с действующей сессией", () => {
    const token = createSessionToken("секрет-владельца");

    for (const path of ["/admin", "/api/rpc/bookings/listUpcoming", "/api/rpc/eventTypes/create"]) {
      const response = proxy(requestFor(path, token));

      expect(getRedirectUrl(response)).toBeNull();
    }
  });

  it("matcher закрывает страницу админки и обе процедуры владельца", () => {
    for (const url of [
      "/admin",
      "/admin/",
      "/admin/event-types",
      "/api/rpc/bookings/listUpcoming",
      "/api/rpc/eventTypes/create",
    ]) {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
    }
  });

  it("matcher не трогает публичные страницы и процедуры гостя", () => {
    for (const url of [
      "/",
      "/login",
      "/booking",
      "/api/rpc/eventTypes/list",
      "/api/rpc/availability/get",
      "/api/rpc/bookings/create",
    ]) {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    }
  });
});
