import { createClient, type Client } from "@libsql/client";
import type { Bindings } from "../types";

// One client per isolate; bindings don't change for the life of a deployment
let client: Client | null = null;

export function getDb(env: Bindings) {
  return (client ??= createClient({
    url: env.TURSO_DATABASE_URL,
    authToken: env.TURSO_AUTH_TOKEN,
  }));
}

let schemaReady: Promise<void> | null = null;

// Creates the schema once per isolate; retries on the next request if it failed
export function ensureSchema(db: Client) {
  schemaReady ??= db
    .execute(
      `
    CREATE TABLE IF NOT EXISTS urls (
      id TEXT PRIMARY KEY,
      original_url TEXT NOT NULL UNIQUE,
      content_type TEXT,
      content_length TEXT,
      filename TEXT,
      created_at INTEGER DEFAULT (unixepoch())
    )
  `,
    )
    .then(() => {
      console.log("calling turso");
    })
    .catch((e) => {
      schemaReady = null;
      throw e;
    });
  return schemaReady;
}

export async function findByUrl(db: Client, url: string) {
  const res = await db.execute({
    sql: "SELECT * FROM urls WHERE original_url = ?",
    args: [url],
  });
  return res.rows[0] ?? null;
}
