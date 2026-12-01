import type { Database } from "@/db";
import { getDb } from "@/db";

export type Context = {
  db: Database;
  now: () => Date;
  owner: boolean;
};

export function createContext(options: { owner?: boolean } = {}): Context {
  return {
    db: getDb(),
    now: () => new Date(),
    owner: options.owner ?? false,
  };
}
