import { createMiddleware } from "hono/factory";
import { getCookie } from "hono/cookie";
import type { AppEnv } from "../types";
import { COOKIE_NAME, verifyToken } from "../lib/session";

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.path === "/api/login" || c.req.path === "/api/logout")
    return next();

  if (!c.env.AUTH_SECRET || !c.env.APP_PASSWORD) {
    console.error("AUTH_SECRET / APP_PASSWORD not set");
    return c.json({ error: "Server auth is not configured" }, 500);
  }

  const ok = await verifyToken(c.env.AUTH_SECRET, getCookie(c, COOKIE_NAME));
  if (!ok) return c.json({ error: "Unauthorized" }, 401);

  return next();
});
