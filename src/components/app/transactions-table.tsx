"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import type { TransactionRow } from "@/server/queries/inventory";
import { CopilotBadge, StatusBadge, TypeBadge } from "./badges";

export function TransactionsTable({ rows, compact = false }: { rows: TransactionRow[]; compact?: boolean }) {
	const { t: dict, f } = useI18n();
	const T = dict.transactions;
	if (!rows.length) {
		return <p className="px-4 py-12 text-center text-sm text-muted-foreground">{T.empty}</p>;
	}
	return (
		<div className="overflow-x-auto">
			<table className="w-full text-sm">
				<thead>
					<tr className="border-b text-left text-xs text-muted-foreground">
						<th className="px-4 py-2.5 font-medium">{T.colNumber}</th>
						<th className="px-4 py-2.5 font-medium">{T.colType}</th>
						<th className="px-4 py-2.5 font-medium">{T.colWarehouse}</th>
						{!compact && <th className="px-4 py-2.5 font-medium">{T.colNote}</th>}
						<th className="px-4 py-2.5 text-right font-medium">{T.colUnits}</th>
						<th className="px-4 py-2.5 font-medium">{T.colStatus}</th>
						{!compact && <th className="px-4 py-2.5 font-medium">{T.colBy}</th>}
						<th className="px-4 py-2.5 font-medium">{T.colDate}</th>
					</tr>
				</thead>
				<tbody>
					{rows.map((t) => (
						<tr key={t.id} className="group border-b last:border-0 hover:bg-muted/50">
							<td className="px-4 py-2.5 whitespace-nowrap">
								<Link href={`/transactions/${t.id}`} className="font-mono text-xs font-medium text-emerald-700 group-hover:underline">
									{t.number}
								</Link>
							</td>
							<td className="px-4 py-2.5">
								<span className="inline-flex items-center gap-1.5">
									<TypeBadge type={t.type} />
									{t.createdVia === "copilot" && <CopilotBadge />}
								</span>
							</td>
							<td className="px-4 py-2.5 whitespace-nowrap">
								{t.warehouse}
								{t.toWarehouse && <span className="text-muted-foreground"> → {t.toWarehouse}</span>}
							</td>
							{!compact && (
								<td className="max-w-56 truncate px-4 py-2.5 text-muted-foreground">{t.supplier ?? t.note ?? "—"}</td>
							)}
							<td className="px-4 py-2.5 text-right tabular-nums">{t.type === "opname" ? T.items(t.lines) : f.number(t.units)}</td>
							<td className="px-4 py-2.5">
								<StatusBadge status={t.status} />
							</td>
							{!compact && <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{t.createdBy}</td>}
							<td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{f.dateTime(t.createdAt)}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
