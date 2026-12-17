import Link from "next/link";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { TransactionRow } from "@/server/queries/inventory";
import { StatusBadge, TypeBadge } from "./badges";

export function TransactionsTable({ rows, compact = false }: { rows: TransactionRow[]; compact?: boolean }) {
	if (!rows.length) {
		return <p className="px-4 py-12 text-center text-sm text-muted-foreground">No transactions match these filters.</p>;
	}
	return (
		<div className="overflow-x-auto">
			<table className="w-full text-sm">
				<thead>
					<tr className="border-b text-left text-xs text-muted-foreground">
						<th className="px-4 py-2.5 font-medium">Number</th>
						<th className="px-4 py-2.5 font-medium">Type</th>
						<th className="px-4 py-2.5 font-medium">Warehouse</th>
						{!compact && <th className="px-4 py-2.5 font-medium">Note</th>}
						<th className="px-4 py-2.5 text-right font-medium">Units</th>
						<th className="px-4 py-2.5 font-medium">Status</th>
						{!compact && <th className="px-4 py-2.5 font-medium">By</th>}
						<th className="px-4 py-2.5 font-medium">Date</th>
					</tr>
				</thead>
				<tbody>
					{rows.map((t) => (
						<tr key={t.id} className="group border-b last:border-0 hover:bg-muted/50">
							<td className="px-4 py-2.5">
								<Link href={`/transactions/${t.id}`} className="font-mono text-xs font-medium text-emerald-700 group-hover:underline">
									{t.number}
								</Link>
							</td>
							<td className="px-4 py-2.5">
								<TypeBadge type={t.type} />
							</td>
							<td className="px-4 py-2.5 whitespace-nowrap">
								{t.warehouse}
								{t.toWarehouse && <span className="text-muted-foreground"> → {t.toWarehouse}</span>}
							</td>
							{!compact && (
								<td className="max-w-56 truncate px-4 py-2.5 text-muted-foreground">{t.supplier ?? t.note ?? "—"}</td>
							)}
							<td className="px-4 py-2.5 text-right tabular-nums">{t.type === "opname" ? `${t.lines} items` : formatNumber(t.units)}</td>
							<td className="px-4 py-2.5">
								<StatusBadge status={t.status} />
							</td>
							{!compact && <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{t.createdBy}</td>}
							<td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{formatDateTime(t.createdAt)}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
