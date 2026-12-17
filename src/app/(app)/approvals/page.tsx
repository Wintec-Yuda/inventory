import { CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge, TypeBadge } from "@/components/app/badges";
import { PageHeader } from "@/components/app/page-header";
import { formatNumber, timeAgo } from "@/lib/format";
import { APPROVAL_QTY_THRESHOLD, can } from "@/lib/rules";
import { requireUser } from "@/server/auth";
import { listPending } from "@/server/queries/inventory";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Approvals" };

export default async function ApprovalsPage() {
	const user = await requireUser();
	if (!can.approve(user.role)) redirect("/transactions?status=pending");
	const rows = await listPending();

	return (
		<>
			<PageHeader
				title="Approvals"
				description={`Stock-outs above ${APPROVAL_QTY_THRESHOLD} units and every stock count need a second pair of eyes.`}
			/>
			{rows.length === 0 ? (
				<div className="rounded-2xl border bg-background px-4 py-16 text-center">
					<CheckCircle2 className="mx-auto size-10 text-emerald-500" />
					<p className="mt-3 font-medium">Nothing to review</p>
					<p className="mt-1 text-sm text-muted-foreground">New requests will show up here and in your notifications.</p>
				</div>
			) : (
				<ul className="grid gap-3 md:grid-cols-2">
					{rows.map((t) => (
						<li key={t.id}>
							<Link href={`/transactions/${t.id}`} className="block rounded-2xl border bg-background p-4 transition hover:border-amber-300 hover:shadow-sm">
								<div className="flex items-center justify-between gap-2">
									<span className="font-mono text-sm font-semibold">{t.number}</span>
									<StatusBadge status={t.status} />
								</div>
								<div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
									<TypeBadge type={t.type} />
									<span className="text-muted-foreground">
										{t.warehouse} · {t.type === "opname" ? `${t.lines} items counted` : `${formatNumber(t.units)} units, ${t.lines} products`}
									</span>
								</div>
								{t.note && <p className="mt-2 line-clamp-1 text-sm">{t.note}</p>}
								<p className="mt-3 text-xs text-muted-foreground">
									Requested by {t.createdBy} · {timeAgo(t.createdAt)}
								</p>
							</Link>
						</li>
					))}
				</ul>
			)}
		</>
	);
}
