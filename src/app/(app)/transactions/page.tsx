import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { TransactionsTable } from "@/components/app/transactions-table";
import { TYPE_LABEL } from "@/lib/rules";
import { cn } from "@/lib/utils";
import type { TransactionStatus, TransactionType } from "@/server/db/schema";
import { getLookups, listTransactions } from "@/server/queries/inventory";

export const metadata: Metadata = { title: "Transactions" };

type SP = { type?: string; status?: string; wh?: string; q?: string; page?: string };

const TYPES = Object.keys(TYPE_LABEL) as TransactionType[];
const STATUSES: TransactionStatus[] = ["pending", "posted", "rejected"];
const select = "h-9 rounded-lg border bg-background px-2.5 text-sm";

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SP> }) {
	const sp = await searchParams;
	const type = TYPES.includes(sp.type as TransactionType) ? (sp.type as TransactionType) : undefined;
	const status = STATUSES.includes(sp.status as TransactionStatus) ? (sp.status as TransactionStatus) : undefined;
	const page = Math.max(1, Number(sp.page) || 1);
	const q = sp.q?.slice(0, 100);

	const [{ rows, total, pageSize }, lookups] = await Promise.all([
		listTransactions({ type, status, warehouseId: /^[0-9a-f-]{36}$/i.test(sp.wh ?? "") ? sp.wh : undefined, q, page }),
		getLookups(),
	]);
	const pages = Math.max(1, Math.ceil(total / pageSize));
	const qs = (patch: Partial<SP>) => {
		const next = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
		return `?${next}`;
	};
	const exportQs = new URLSearchParams(Object.entries({ type, status, wh: sp.wh, q }).filter(([, v]) => v) as [string, string][]);

	return (
		<>
			<PageHeader title="Transactions" description={`${total.toLocaleString("en-US")} transactions in the ledger.`} />

			<div className="rounded-2xl border bg-background">
				{/* Plain GET form: filters work without JavaScript and stay in the URL. */}
				<form className="flex flex-wrap items-center gap-2 border-b p-3">
					<input name="q" defaultValue={q} placeholder="Search number or note…" className="h-9 min-w-48 flex-1 rounded-lg border bg-background px-3 text-sm" />
					<select name="type" defaultValue={type ?? ""} className={select} aria-label="Type">
						<option value="">All types</option>
						{TYPES.map((t) => (
							<option key={t} value={t}>
								{TYPE_LABEL[t]}
							</option>
						))}
					</select>
					<select name="status" defaultValue={status ?? ""} className={select} aria-label="Status">
						<option value="">Any status</option>
						{STATUSES.map((s) => (
							<option key={s} value={s} className="capitalize">
								{s[0].toUpperCase() + s.slice(1)}
							</option>
						))}
					</select>
					<select name="wh" defaultValue={sp.wh ?? ""} className={select} aria-label="Warehouse">
						<option value="">All warehouses</option>
						{lookups.warehouses.map((w) => (
							<option key={w.id} value={w.id}>
								{w.code}
							</option>
						))}
					</select>
					<button className="h-9 rounded-lg bg-foreground px-3 text-sm font-medium text-background">Filter</button>
					{(type || status || sp.wh || q) && (
						<Link href="/transactions" className="h-9 px-2 text-sm leading-9 text-muted-foreground hover:text-foreground">
							Clear
						</Link>
					)}
					<a href={`/api/export/transactions?${exportQs}`} className="ml-auto h-9 rounded-lg border px-3 text-sm leading-9 font-medium hover:bg-muted">
						Export CSV
					</a>
				</form>

				<TransactionsTable rows={rows} />

				<div className="flex items-center justify-between border-t px-4 py-2.5 text-sm">
					<span className="text-xs text-muted-foreground">
						Page {page} of {pages}
					</span>
					<div className="flex gap-1">
						{[
							{ href: qs({ page: String(page - 1) }), disabled: page <= 1, icon: ChevronLeft, label: "Previous page" },
							{ href: qs({ page: String(page + 1) }), disabled: page >= pages, icon: ChevronRight, label: "Next page" },
						].map(({ href, disabled, icon: Icon, label }) => (
							<Link
								key={label}
								href={href}
								aria-label={label}
								aria-disabled={disabled}
								className={cn("grid size-8 place-items-center rounded-md border hover:bg-muted", disabled && "pointer-events-none opacity-40")}
							>
								<Icon className="size-4" />
							</Link>
						))}
					</div>
				</div>
			</div>
		</>
	);
}
