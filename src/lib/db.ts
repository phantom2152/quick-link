import { createClient, type Client } from "@libsql/client";
import type { Bindings } from "../types";

export function getDb(env: Bindings) {
  return createClient({
    url: env.TURSO_DATABASE_URL,
    authToken: env.TURSO_AUTH_TOKEN,
  });
}

export async function initDB(url: string, authToken: string) {
  const turso = createClient({
    url,
    authToken,
  });

  await turso.execute(`
    CREATE TABLE IF NOT EXISTS urls (
      id TEXT PRIMARY KEY,
      original_url TEXT NOT NULL UNIQUE,
      content_type TEXT,
      content_length TEXT,
      filename TEXT,
      created_at INTEGER DEFAULT (unixepoch())
    )
  `);
  console.log("calling turso");
}

export async function findByUrl(db: Client, url: string) {
  const res = await db.execute({
    sql: "SELECT * FROM urls WHERE original_url = ?",
    args: [url],
  });
  return res.rows[0] ?? null;
}
