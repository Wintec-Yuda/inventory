import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// Reuse one client across hot reloads in dev.
const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };

// Production uses Supabase's session pooler (port 5432): the transaction pooler hangs when
// postgres-js pipelines parallel queries. Session mode allows only 15 clients in total, so each
// serverless instance keeps at most 2 connections and closes them once idle.
export const client =
	globalForDb.pg ??
	postgres(url, { prepare: false, max: 2, idle_timeout: 10, connect_timeout: 10, max_lifetime: 60 * 5 });
if (process.env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle(client, { schema, casing: "snake_case" });
export type Db = typeof db;
export { schema };
