import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { StatusBadge, TypeBadge } from "@/components/app/badges";
import { PageHeader } from "@/components/app/page-header";
import { getI18n, pageTitle } from "@/i18n/server";
import { APPROVAL_QTY_THRESHOLD, can } from "@/lib/rules";
import { requireUser } from "@/server/auth";
import { listPending } from "@/server/queries/inventory";
import { redirect } from "next/navigation";

export const generateMetadata = pageTitle((t) => t.nav.approvals);

export default async function ApprovalsPage() {
	const user = await requireUser();
	if (!can.approve(user.role)) redirect("/transactions?status=pending");
	const [rows, { t: dict, f }] = await Promise.all([listPending(), getI18n()]);
	const A = dict.approvals;

	return (
		<>
			<PageHeader
				title={A.title}
				description={A.subtitle(APPROVAL_QTY_THRESHOLD)}
			/>
			{rows.length === 0 ? (
				<div className="rounded-2xl border bg-background px-4 py-16 text-center">
					<CheckCircle2 className="mx-auto size-10 text-emerald-500" />
					<p className="mt-3 font-medium">{A.emptyTitle}</p>
					<p className="mt-1 text-sm text-muted-foreground">{A.emptyText}</p>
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
										{t.warehouse} · {t.type === "opname" ? A.countedItems(t.lines) : A.unitsProducts(f.number(t.units), t.lines)}
									</span>
								</div>
								{t.note && <p className="mt-2 line-clamp-1 text-sm">{t.note}</p>}
								<p className="mt-3 text-xs text-muted-foreground">
									{A.requestedBy(t.createdBy, f.timeAgo(t.createdAt))}
								</p>
							</Link>
						</li>
					))}
				</ul>
			)}
		</>
	);
}
