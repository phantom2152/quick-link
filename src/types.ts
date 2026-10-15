import type { Client } from "@libsql/client";

export type Bindings = {
  TURSO_DATABASE_URL: string;
  TURSO_AUTH_TOKEN: string;
  APP_PASSWORD: string;
  AUTH_SECRET: string;
  LOGIN_LIMITER: {
    limit(opts: { key: string }): Promise<{ success: boolean }>;
  };
};

export type Variables = {
  db: Client;
};

export type AppEnv = { Bindings: Bindings; Variables: Variables };
