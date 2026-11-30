import { createRouterClient } from "@orpc/server";

import { createContext } from "@/server/context";
import { router } from "@/server/router";

/**
 * Клиент для Server Components: вызывает роутер в процессе, без HTTP.
 * `owner: true` передают страницы за proxy, где владелец уже аутентифицирован.
 */
export function createServerClient(options: { owner?: boolean } = {}) {
  return createRouterClient(router, { context: createContext(options) });
}
