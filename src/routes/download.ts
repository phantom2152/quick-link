import { Hono } from "hono";
import type { AppEnv } from "../types";
import { getDb } from "../lib/db";

const download = new Hono<AppEnv>();

download.get("/download/:id/:filename?", async (c) => {
  try {
    const turso = getDb(c.env);

    const { id } = c.req.param();

    const result = await turso.execute({
      sql: "SELECT * FROM urls WHERE id = ?",
      args: [id],
    });

    if (result.rows.length === 0) {
      return c.text("Not found", 404);
    }

    const record = result.rows[0];
    if (!record) {
      return c.text("Not found", 404);
    }
    const originalUrl = record.original_url as string;
    const dbFilename = record.filename as string;

    // Get Range header from incoming request
    const rangeHeader = c.req.header("range");

    const fetchHeaders = new Headers();
    if (rangeHeader) fetchHeaders.set("Range", rangeHeader);

    const fileResponse = await fetch(originalUrl, { headers: fetchHeaders });

    // Pass 416 through so clients know the file is already complete
    if (fileResponse.status === 416) {
      const h = new Headers();
      const cr = fileResponse.headers.get("content-range");
      if (cr) h.set("Content-Range", cr);
      return new Response(null, { status: 416, headers: h });
    }

    if (!fileResponse.ok) {
      return c.text("Failed to fetch original file", 502);
    }

    const headers = new Headers({
      "Content-Type":
        fileResponse.headers.get("content-type") ||
        (record.content_type as string),
      "Access-Control-Allow-Origin": "*",
    });

    // Only pass through what upstream actually said. No DB fallback.
    for (const name of [
      "content-length",
      "content-range",
      "accept-ranges",
      "etag",
      "last-modified",
    ]) {
      const v = fileResponse.headers.get(name);
      if (v) headers.set(name, v);
    }

    if (dbFilename) {
      const ascii = dbFilename.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");
      headers.set(
        "Content-Disposition",
        `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(dbFilename)}`,
      );
    }

    return new Response(fileResponse.body, {
      status: fileResponse.status,
      headers,
    });
  } catch (error) {
    console.error("Error streaming file:", error);
    return c.text("Internal server error", 500);
  }
});

export default download;
