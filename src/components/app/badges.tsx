"use client";

import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, ArrowUpRight, ClipboardList, Sparkles } from "lucide-react";
import { useI18n } from "@/i18n/client";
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
	const { t } = useI18n();
	return (
		<span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", tone, className)}>
			<Icon className="size-3" />
			{t.types[type]}
		</span>
	);
}

const STATUS_META: Record<TransactionStatus, { className: string }> = {
	draft: { className: "bg-muted text-muted-foreground ring-border" },
	pending: { className: "bg-amber-50 text-amber-800 ring-amber-600/20" },
	posted: { className: "bg-emerald-50 text-emerald-800 ring-emerald-600/20" },
	rejected: { className: "bg-red-50 text-red-700 ring-red-600/20" },
};

export function StatusBadge({ status, className }: { status: TransactionStatus; className?: string }) {
	const meta = STATUS_META[status];
	const { t } = useI18n();
	return (
		<span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", meta.className, className)}>
			<span className="size-1.5 rounded-full bg-current opacity-70" />
			{t.statuses[status]}
		</span>
	);
}

export function StockBadge({ qty, min }: { qty: number; min: number }) {
	const { t } = useI18n();
	if (qty <= 0) return <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-600/20 ring-inset">{t.stockBadge.out}</span>;
	if (qty < min) return <span className="rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-700 ring-1 ring-orange-600/20 ring-inset">{t.stockBadge.low}</span>;
	return <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 ring-inset">{t.stockBadge.ok}</span>;
}

/** Marks transactions that Gudangku Copilot created through /api/agent. */
export function CopilotBadge({ className, href }: { className?: string; href?: string }) {
	const { t } = useI18n();
	const cls = cn(
		"inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-indigo-700 ring-1 ring-indigo-600/15 ring-inset",
		href && "transition hover:bg-indigo-100",
		className,
	);
	const body = (
		<>
			<Sparkles className="size-3" />
			{t.copilot.badge}
			{href && <ArrowUpRight className="size-3 opacity-60" />}
		</>
	);
	// Tables keep the plain badge; the transaction page links it to the conversation in Copilot.
	return href ? (
		<a href={href} target="_blank" rel="noreferrer" title={t.copilot.badgeOpen} className={cls}>
			{body}
		</a>
	) : (
		<span title={t.copilot.badgeHint} className={cls}>
			{body}
		</span>
	);
}
