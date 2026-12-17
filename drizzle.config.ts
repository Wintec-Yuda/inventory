import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// ENV_FILE lets the same config target production: ENV_FILE=.env.production.local
config({ path: process.env.ENV_FILE ?? ".env.local" });

export default defineConfig({
	dialect: "postgresql",
	schema: "./src/server/db/schema.ts",
	out: "./drizzle",
	dbCredentials: { url: process.env.DATABASE_URL! },
	strict: true,
});
