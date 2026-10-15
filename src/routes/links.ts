import { Hono } from "hono";
import type { Row } from "@libsql/client";
import { nanoid } from "nanoid";
import type { AppEnv } from "../types";
import { getDb, findByUrl } from "../lib/db";
import { resolveFilename } from "../lib/filename";

const links = new Hono<AppEnv>();

function toResponse(r: Row, isExisting: boolean) {
  const filename = (r.filename as string) || "download.bin";
  return {
    success: true,
    id: r.id,
    download_url: `/download/${r.id}/${encodeURIComponent(filename)}`,
    ...(isExisting && { is_existing: true }),
    metadata: {
      content_type: r.content_type,
      content_length: r.content_length,
      filename,
    },
  };
}

// API: Create transload link
links.post("/api/create", async (c) => {
  try {
    const turso = getDb(c.env);

    const body = await c.req.json().catch(() => null);
    const url = typeof body?.url === "string" ? body.url.trim() : "";

    if (!url) return c.json({ error: "URL is required" }, 400);
    if (url.length > 2048) return c.json({ error: "URL too long" }, 400);

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return c.json({ error: "Invalid URL" }, 400);
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return c.json({ error: "Only http(s) URLs are allowed" }, 400);
    }

    // Dedupe
    const existing = await findByUrl(turso, url);
    if (existing) return c.json(toResponse(existing, true));

    // Fetch headers only
    let response: Response;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
      response = await fetch(url, {
        method: "GET",
        signal: controller.signal,
        redirect: "follow",
      });
    } catch {
      return c.json({ error: "Could not reach that URL" }, 502);
    } finally {
      clearTimeout(timeoutId);
    }

    const status = response.status;
    const contentType =
      response.headers.get("content-type") || "application/octet-stream";
    const contentLength = response.headers.get("content-length") || "";
    const disposition = response.headers.get("content-disposition");
    const finalUrl = response.url || url;

    // We only wanted headers; stop the body from downloading
    await response.body?.cancel().catch(() => {});

    if (status < 200 || status >= 300) {
      return c.json({ error: `That URL returned HTTP ${status}` }, 400);
    }

    const filename = resolveFilename(disposition, finalUrl, url);

    // Insert; if a concurrent request won the race, ON CONFLICT skips ours
    const id = nanoid(10);
    await turso.execute({
      sql: `INSERT INTO urls (id, original_url, content_type, content_length, filename)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(original_url) DO NOTHING`,
      args: [id, url, contentType, contentLength, filename],
    });

    const row = await findByUrl(turso, url);
    if (!row) return c.json({ error: "Internal server error" }, 500);

    return c.json(toResponse(row, row.id !== id));
  } catch (error) {
    console.error("Error creating transload:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

links.post("/api/urls/delete", async (c) => {
  try {
    const body = await c.req.json().catch(() => null);
    const ids: unknown[] = Array.isArray(body?.ids)
      ? [...new Set(body.ids)]
      : [];

    const valid =
      ids.length >= 1 &&
      ids.length <= 100 &&
      ids.every((x) => typeof x === "string" && x.length > 0 && x.length <= 64);
    if (!valid) return c.json({ error: "ids must be 1-100 strings" }, 400);

    const turso = getDb(c.env);

    const result = await turso.execute({
      sql: `DELETE FROM urls WHERE id IN (${ids.map(() => "?").join(",")})`,
      args: ids as string[],
    });

    return c.json({ success: true, deleted: result.rowsAffected });
  } catch (error) {
    console.error("Error deleting URLs:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// API: List all URLs (newest first, paginated)
links.get("/api/urls", async (c) => {
  try {
    const turso = getDb(c.env);

    const page = Math.max(1, parseInt(c.req.query("page") || "1"));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(c.req.query("limit") || "50")),
    );
    const offset = (page - 1) * limit;

    const [rows, countResult] = await Promise.all([
      turso.execute({
        sql: `SELECT id, original_url, content_type, content_length, filename, created_at
              FROM urls
              ORDER BY created_at DESC
              LIMIT ? OFFSET ?`,
        args: [limit, offset],
      }),
      turso.execute("SELECT COUNT(*) as total FROM urls"),
    ]);

    const total = Number(countResult.rows[0]?.total ?? 0);

    return c.json({
      urls: rows.rows,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Error listing URLs:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

// API: Get link info
links.get("/api/info/:id", async (c) => {
  try {
    const turso = getDb(c.env);

    const { id } = c.req.param();

    const result = await turso.execute({
      sql: "SELECT * FROM urls WHERE id = ?",
      args: [id],
    });

    if (result.rows.length === 0) {
      return c.json({ error: "Not found" }, 404);
    }

    return c.json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching info:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

export default links;
