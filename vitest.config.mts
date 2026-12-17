import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:54329/inventory_test";

export default defineConfig({
	resolve: {
		alias: {
			"@": fileURLToPath(new URL("./src", import.meta.url)),
			"server-only": fileURLToPath(new URL("./tests/stub-server-only.ts", import.meta.url)),
		},
	},
	test: {
		environment: "node",
		globalSetup: ["./tests/global-setup.ts"],
		env: { DATABASE_URL: TEST_DATABASE_URL, TEST_DATABASE_URL },
		// Tests share one database, so run files one after another.
		fileParallelism: false,
		testTimeout: 30_000,
		hookTimeout: 60_000,
	},
});
