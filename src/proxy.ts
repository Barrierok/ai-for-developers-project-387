import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { isValidSessionToken, SESSION_COOKIE } from "@/lib/auth";

/**
 * В Next.js 16 middleware переименован в proxy: файл проверяет сессию
 * владельца календаря до страницы админки и до RPC-процедур владельца
 * (лента предстоящих записей и создание типа события). Гость без
 * действующей сессии перенаправляется на страницу входа — для RPC это
 * тоже осознанный 307, а не 401: так решено в #23, данных запрос не вернёт.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!isValidSessionToken(token)) {
    return NextResponse.redirect(new URL("/login", request.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/rpc/bookings/listUpcoming", "/api/rpc/eventTypes/create"],
};
