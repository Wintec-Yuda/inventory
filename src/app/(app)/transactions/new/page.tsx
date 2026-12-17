import type { Metadata } from "next";
import Link from "next/link";
import { TRANSACTION_ACTIONS } from "@/components/app/transaction-actions";
import { PageHeader } from "@/components/app/page-header";
import { cn } from "@/lib/utils";
import type { TransactionType } from "@/server/db/schema";
import { getFormData } from "@/server/queries/inventory";
import { TransactionForm } from "./transaction-form";

export const metadata: Metadata = { title: "New transaction" };

const TYPES = TRANSACTION_ACTIONS.map((a) => a.type) as TransactionType[];

export default async function NewTransactionPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
	const { type: raw } = await searchParams;
	const type: TransactionType = TYPES.includes(raw as TransactionType) ? (raw as TransactionType) : "out";
	const meta = TRANSACTION_ACTIONS.find((a) => a.type === type)!;
	const data = await getFormData();

	return (
		<>
			<PageHeader title={`New ${meta.label.toLowerCase()}`} description={meta.hint} />
			<nav className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-muted p-1 text-sm sm:inline-flex">
				{TRANSACTION_ACTIONS.map((a) => (
					<Link
						key={a.type}
						href={`?type=${a.type}`}
						className={cn(
							"flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium",
							a.type === type ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
						)}
					>
						<a.icon className="size-4" />
						{a.label}
					</Link>
				))}
			</nav>
			{/* key resets the form when switching type */}
			<TransactionForm key={type} type={type} products={data.products} warehouses={data.warehouses} suppliers={data.suppliers} />
		</>
	);
}
