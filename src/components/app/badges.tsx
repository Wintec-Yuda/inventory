import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, ClipboardList } from "lucide-react";
import { TYPE_LABEL } from "@/lib/rules";
import { cn } from "@/lib/utils";
import type { TransactionStatus, TransactionType } from "@/server/db/schema";

const TYPE_META: Record<TransactionType, { icon: typeof ArrowDownToLine; className: string }> = {
	in: { icon: ArrowDownToLine, className: "text-emerald-700 bg-emerald-50 ring-emerald-600/15" },
	out: { icon: ArrowUpFromLine, className: "text-orange-700 bg-orange-50 ring-orange-600/15" },
	transfer: { icon: ArrowLeftRight, className: "text-sky-700 bg-sky-50 ring-sky-600/15" },
	opname: { icon: ClipboardList, className: "text-violet-700 bg-violet-50 ring-violet-600/15" },
};

export function TypeBadge({ type, className }: { type: TransactionType; className?: string }) {
	const { icon: Icon, className: tone } = TYPE_META[type];
	return (
		<span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", tone, className)}>
			<Icon className="size-3" />
			{TYPE_LABEL[type]}
		</span>
	);
}

const STATUS_META: Record<TransactionStatus, { label: string; className: string }> = {
	draft: { label: "Draft", className: "bg-muted text-muted-foreground ring-border" },
	pending: { label: "Pending approval", className: "bg-amber-50 text-amber-800 ring-amber-600/20" },
	posted: { label: "Posted", className: "bg-emerald-50 text-emerald-800 ring-emerald-600/20" },
	rejected: { label: "Rejected", className: "bg-red-50 text-red-700 ring-red-600/20" },
};

export function StatusBadge({ status, className }: { status: TransactionStatus; className?: string }) {
	const meta = STATUS_META[status];
	return (
		<span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", meta.className, className)}>
			<span className="size-1.5 rounded-full bg-current opacity-70" />
			{meta.label}
		</span>
	);
}

export function StockBadge({ qty, min }: { qty: number; min: number }) {
	if (qty <= 0) return <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-600/20 ring-inset">Out of stock</span>;
	if (qty < min) return <span className="rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-700 ring-1 ring-orange-600/20 ring-inset">Low stock</span>;
	return <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 ring-inset">In stock</span>;
}
