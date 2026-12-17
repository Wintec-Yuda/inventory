import { csvResponse, toCSV } from "@/lib/csv";
import { getI18n } from "@/i18n/server";
import { getCurrentUser } from "@/server/auth";
import type { TransactionStatus, TransactionType } from "@/server/db/schema";
import { listTransactions } from "@/server/queries/inventory";

const TYPES = ["in", "out", "transfer", "opname"];
const STATUSES = ["draft", "pending", "posted", "rejected"];

export async function GET(req: Request) {
	if (!(await getCurrentUser())) return new Response("Unauthorized", { status: 401 });
	const p = new URL(req.url).searchParams;
	const type = TYPES.includes(p.get("type") ?? "") ? (p.get("type") as TransactionType) : undefined;
	const status = STATUSES.includes(p.get("status") ?? "") ? (p.get("status") as TransactionStatus) : undefined;
	const wh = /^[0-9a-f-]{36}$/i.test(p.get("wh") ?? "") ? p.get("wh")! : undefined;

	const { t: dict } = await getI18n();
	const { rows } = await listTransactions({ type, status, warehouseId: wh, q: p.get("q")?.slice(0, 100) || undefined, pageSize: 5000 });
	const body = toCSV(
		dict.csv.transactions,
		rows.map((t) => [
			t.number,
			dict.types[t.type],
			dict.statuses[t.status],
			t.warehouse,
			t.toWarehouse,
			t.supplier,
			t.lines,
			t.units,
			t.note,
			t.createdBy,
			new Date(t.createdAt).toISOString(),
		]),
	);
	return csvResponse(`transactions-${new Date().toISOString().slice(0, 10)}.csv`, body);
}
