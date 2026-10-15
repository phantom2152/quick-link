import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types";
import { getDb, ensureSchema } from "../lib/db";

// Puts the shared client on the context as c.get("db")
export const withDb = createMiddleware<AppEnv>(async (c, next) => {
  c.set("db", getDb(c.env));
  await next();
});

// Makes sure the table exists before any /api/* route touches it
export const withSchema = createMiddleware<AppEnv>(async (c, next) => {
  await ensureSchema(c.get("db"));
  await next();
});
