import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// Reuse one client across hot reloads in dev.
const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };

// Production uses Supabase's transaction pooler (port 6543), which suits serverless: idle clients
// hold no database connection. The pooler stalls when postgres-js pipelines several queries on one
// connection, so max_pipeline: 1 sends one query at a time per connection. prepare: false is
// required by the pooler, and fetch_types: false skips a type lookup on every new connection.
export const client =
	globalForDb.pg ??
	postgres(url, {
		prepare: false,
		fetch_types: false,
		max: 5,
		max_pipeline: 1,
		idle_timeout: 20,
		connect_timeout: 10,
	});
if (process.env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle(client, { schema, casing: "snake_case" });
export type Db = typeof db;
export { schema };
