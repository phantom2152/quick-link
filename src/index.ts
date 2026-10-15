import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "./types";
import { requireAuth } from "./middleware/auth";
import { withDb, withSchema } from "./middleware/db";
import authRoutes from "./routes/auth";
import linkRoutes from "./routes/links";
import downloadRoutes from "./routes/download";

const app = new Hono<AppEnv>();

// Order matters:
// 1. auth guard for /api/* (login/logout are exempt inside it)
// 2. login/logout, which don't need the DB
// 3. shared DB client for everything below
// 4. schema check for /api/* only (downloads skip it)
app.use("/api/*", requireAuth);
app.route("/", authRoutes);
app.use("*", withDb);
app.use("/api/*", withSchema);
app.route("/", linkRoutes);
app.route("/", downloadRoutes);

app.onError((err, c) => {
  if (err instanceof HTTPException) return err.getResponse();
  console.error(`${c.req.method} ${c.req.path} failed:`, err);
  return c.req.path.startsWith("/api/")
    ? c.json({ error: "Internal server error" }, 500)
    : c.text("Internal server error", 500);
});

export default app;
