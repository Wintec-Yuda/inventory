// Usage: npm run db:seed  (wipes the database and rebuilds the demo data)
import { client, db } from "../src/server/db";
import { resetDemo } from "../src/server/seed/reset";

async function main() {
	const result = await resetDemo(db);
	console.log(`Seeded ${result.transactions} transactions (${result.pending} pending) in ${result.ms} ms`);
}

main()
	.catch((err) => {
		console.error(err);
		process.exitCode = 1;
	})
	.finally(() => client.end());
