import { Hono } from "hono";
import { setCookie, deleteCookie } from "hono/cookie";
import type { AppEnv } from "../types";
import {
  COOKIE_NAME,
  SESSION_SECONDS,
  makeToken,
  safeEqual,
} from "../lib/session";

const auth = new Hono<AppEnv>();

auth.post("/api/login", async (c) => {
  const ip = c.req.header("cf-connecting-ip") ?? "unknown";
  const { success } = await c.env.LOGIN_LIMITER.limit({ key: ip });
  if (!success) {
    return c.json({ error: "Too many attempts, try again in a minute" }, 429);
  }
  if (!c.env.AUTH_SECRET || !c.env.APP_PASSWORD) {
    console.error("AUTH_SECRET / APP_PASSWORD not set");
    return c.json({ error: "Server auth is not configured" }, 500);
  }

  const body = await c.req.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";

  if (
    password.length > 512 ||
    !(await safeEqual(password, c.env.APP_PASSWORD))
  ) {
    return c.json<{ error: string }>({ error: "Wrong password" }, 401);
  }

  const token = await makeToken(c.env.AUTH_SECRET);
  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "Strict",
    path: "/",
    maxAge: SESSION_SECONDS,
    secure: new URL(c.req.url).protocol === "https:", // off on http://localhost so Safari keeps it
  });
  return c.json({ success: true });
});

// Behind requireAuth, so it's 200 when logged in and 401 otherwise.
// The frontend calls this on load to decide between the app and the login screen.
auth.get("/api/me", (c) => c.json({ authenticated: true }));

auth.post("/api/logout", (c) => {
  deleteCookie(c, COOKIE_NAME, { path: "/" });
  return c.json({ success: true });
});

export default auth;
