import { Hono } from "hono";
import type { Row } from "@libsql/client";
import { nanoid } from "nanoid";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import type { AppEnv } from "../types";
import { findByUrl } from "../lib/db";
import { resolveFilename } from "../lib/filename";
import { badRequest } from "../lib/validate";

const links = new Hono<AppEnv>();

const createSchema = z.object({
  url: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : ""),
    z
      .string()
      .min(1, "URL is required")
      .max(2048, "URL too long")
      .superRefine((u, ctx) => {
        let parsed: URL;
        try {
          parsed = new URL(u);
        } catch {
          ctx.addIssue({ code: "custom", message: "Invalid URL" });
          return;
        }
        if (!["http:", "https:"].includes(parsed.protocol)) {
          ctx.addIssue({
            code: "custom",
            message: "Only http(s) URLs are allowed",
          });
        }
      }),
  ),
});

const IDS_MESSAGE = "ids must be 1-100 strings";
const deleteSchema = z.object({
  ids: z.preprocess(
    (v) => (Array.isArray(v) ? [...new Set(v)] : []),
    z.array(z.string().min(1).max(64)).min(1).max(100),
  ),
});

// Missing/garbage -> default, otherwise clamp into [1, max]
const clampedInt = (def: number, max: number) =>
  z
    .string()
    .optional()
    .transform((v) => {
      const n = parseInt(v ?? "", 10);
      return Number.isNaN(n) ? def : Math.min(max, Math.max(1, n));
    });

const listSchema = z.object({
  page: clampedInt(1, Number.MAX_SAFE_INTEGER),
  limit: clampedInt(50, 100),
  q: z
    .string()
    .optional()
    .transform((v) => (v ?? "").trim().slice(0, 100)),
});

// Escape LIKE wildcards so a search for "100%" or "a_b" is taken literally
const escapeLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");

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
links.post(
  "/api/create",
  zValidator("json", createSchema, badRequest()),
  async (c) => {
    const turso = c.get("db");
    const { url } = c.req.valid("json");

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
  },
);

links.post(
  "/api/urls/delete",
  zValidator("json", deleteSchema, badRequest(IDS_MESSAGE)),
  async (c) => {
    const turso = c.get("db");
    const { ids } = c.req.valid("json") as { ids: string[] };

    const result = await turso.execute({
      sql: `DELETE FROM urls WHERE id IN (${ids.map(() => "?").join(",")})`,
      args: ids,
    });

    return c.json({ success: true, deleted: result.rowsAffected });
  },
);

// API: List URLs (newest first, paginated, optional ?q= filter on name or URL/host)
links.get(
  "/api/urls",
  zValidator("query", listSchema, badRequest()),
  async (c) => {
    const turso = c.get("db");
    const { page, limit, q } = c.req.valid("query");
    const offset = (page - 1) * limit;

    // LIKE is case-insensitive for ASCII in SQLite
    const where = q
      ? "WHERE (filename LIKE ? ESCAPE '\\' OR original_url LIKE ? ESCAPE '\\')"
      : "";
    const filterArgs = q ? [`%${escapeLike(q)}%`, `%${escapeLike(q)}%`] : [];

    const [rows, countResult] = await Promise.all([
      turso.execute({
        sql: `SELECT id, original_url, content_type, content_length, filename, created_at
              FROM urls
              ${where}
              ORDER BY created_at DESC
              LIMIT ? OFFSET ?`,
        args: [...filterArgs, limit, offset],
      }),
      turso.execute({
        sql: `SELECT COUNT(*) as total FROM urls ${where}`,
        args: filterArgs,
      }),
    ]);

    const total = Number(countResult.rows[0]?.total ?? 0);

    return c.json({
      urls: rows.rows,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    });
  },
);

// API: Get link info
links.get("/api/info/:id", async (c) => {
  const turso = c.get("db");
  const { id } = c.req.param();

  const result = await turso.execute({
    sql: "SELECT * FROM urls WHERE id = ?",
    args: [id],
  });

  if (result.rows.length === 0) {
    return c.json({ error: "Not found" }, 404);
  }

  return c.json(result.rows[0]);
});

export default links;
