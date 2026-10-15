import { Hono } from "hono";
import type { AppEnv } from "./types";
import { requireAuth } from "./middleware/auth";
import { ensureSchema } from "./middleware/db";
import authRoutes from "./routes/auth";
import linkRoutes from "./routes/links";
import downloadRoutes from "./routes/download";

const app = new Hono<AppEnv>();

// Order matters (same as before the split):
// 1. auth guard for /api/* (login/logout are exempt inside it)
// 2. login/logout, which don't need the DB
// 3. lazy schema init, then everything that touches the DB
app.use("/api/*", requireAuth);
app.route("/", authRoutes);
app.use("*", ensureSchema);
app.route("/", linkRoutes);
app.route("/", downloadRoutes);

export default app;
