import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types";
import { initDB } from "../lib/db";

let dbReady: Promise<unknown> | null = null;

// Lazily creates the schema once per isolate; retries if the first attempt failed
export const ensureSchema = createMiddleware<AppEnv>(async (c, next) => {
  dbReady ??= initDB(c.env.TURSO_DATABASE_URL, c.env.TURSO_AUTH_TOKEN).catch(
    (e) => {
      dbReady = null;
      throw e;
    },
  );
  await dbReady;
  await next();
});
