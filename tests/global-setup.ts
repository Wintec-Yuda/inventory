import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/** Creates a fresh test database and applies every migration once per test run. */
export default async function setup() {
	const url = new URL(process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:54329/inventory_test");
	const name = url.pathname.slice(1);
	if (!/^[a-z0-9_]*_test$/.test(name)) throw new Error(`Refusing to use "${name}" as a test database (name must end in _test).`);

	const adminUrl = new URL(url);
	adminUrl.pathname = "/postgres";
	const admin = postgres(adminUrl.toString(), { max: 1, onnotice: () => {} });
	await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
	await admin.unsafe(`CREATE DATABASE ${name}`);
	await admin.end();

	const client = postgres(url.toString(), { max: 1, onnotice: () => {} });
	await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
	await client.end();
}
