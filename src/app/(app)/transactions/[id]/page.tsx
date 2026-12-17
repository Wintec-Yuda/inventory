import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge, TypeBadge } from "@/components/app/badges";
import { formatDateTime, formatIDR, formatNumber } from "@/lib/format";
import { can } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth";
import { getTransaction } from "@/server/queries/inventory";
import { DecisionPanel } from "./decision-panel";

type Props = { params: Promise<{ id: string }> };
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { id } = await params;
	const t = isUuid(id) ? await getTransaction(id) : null;
	return { title: t?.number ?? "Transaction" };
}

export default async function TransactionPage({ params }: Props) {
	const [{ id }, user] = await Promise.all([params, requireUser()]);
	if (!isUuid(id)) notFound();
	const t = await getTransaction(id);
	if (!t) notFound();

	const isPending = t.status === "pending";
	const showCost = t.status === "posted"; // cost is fixed at posting time (moving average)
	const total = t.items.reduce((a, i) => a + i.quantity * Number(i.unitCost ?? 0), 0);

	const timeline = [
		{ label: "Created", by: t.createdBy, at: t.createdAt, tone: "bg-muted-foreground" },
		t.status === "rejected" && { label: "Rejected", by: t.approvedBy, at: t.approvedAt, tone: "bg-red-500" },
		t.status === "posted" && t.approvedBy && { label: "Approved", by: t.approvedBy, at: t.approvedAt, tone: "bg-sky-500" },
		t.status === "posted" && { label: "Posted to ledger", by: null, at: t.postedAt, tone: "bg-emerald-500" },
		isPending && { label: "Waiting for approval", by: null, at: null, tone: "bg-amber-400 animate-pulse" },
	].filter(Boolean) as { label: string; by: string | null; at: Date | null; tone: string }[];

	return (
		<>
			<Link href="/transactions" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
				<ChevronLeft className="size-4" /> Transactions
			</Link>

			<div className="mb-6 flex flex-wrap items-center gap-3">
				<h1 className="font-mono text-2xl font-semibold tracking-tight">{t.number}</h1>
				<TypeBadge type={t.type} />
				<StatusBadge status={t.status} />
			</div>

			<div className="grid gap-4 lg:grid-cols-[1fr_320px]">
				<div className="space-y-4">
					<section className="grid gap-4 rounded-2xl border bg-background p-4 text-sm sm:grid-cols-3 sm:p-5">
						<div>
							<p className="text-xs text-muted-foreground">{t.type === "transfer" ? "From" : "Warehouse"}</p>
							<p className="mt-0.5 font-medium">{t.warehouse}</p>
						</div>
						{t.toWarehouse && (
							<div>
								<p className="text-xs text-muted-foreground">To</p>
								<p className="mt-0.5 font-medium">{t.toWarehouse}</p>
							</div>
						)}
						{t.supplier && (
							<div>
								<p className="text-xs text-muted-foreground">Supplier</p>
								<p className="mt-0.5 font-medium">{t.supplier}</p>
							</div>
						)}
						<div>
							<p className="text-xs text-muted-foreground">Note</p>
							<p className="mt-0.5">{t.note ?? "—"}</p>
						</div>
					</section>

					{t.status === "rejected" && t.rejectionReason && (
						<div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
							<p className="font-semibold">Rejected by {t.approvedBy}</p>
							<p className="mt-1">{t.rejectionReason}</p>
						</div>
					)}

					<section className="rounded-2xl border bg-background">
						<h2 className="border-b px-4 py-3 text-sm font-semibold">Items</h2>
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead>
									<tr className="border-b text-left text-xs text-muted-foreground">
										<th className="px-4 py-2.5 font-medium">Product</th>
										{t.type === "opname" ? (
											<>
												<th className="px-4 py-2.5 text-right font-medium">{isPending ? "System now" : "System"}</th>
												<th className="px-4 py-2.5 text-right font-medium">Counted</th>
												<th className="px-4 py-2.5 text-right font-medium">Difference</th>
											</>
										) : (
											<>
												{isPending && <th className="px-4 py-2.5 text-right font-medium">Available now</th>}
												<th className="px-4 py-2.5 text-right font-medium">Quantity</th>
											</>
										)}
										{showCost && <th className="px-4 py-2.5 text-right font-medium">Unit cost</th>}
										{showCost && t.type !== "opname" && <th className="px-4 py-2.5 text-right font-medium">Subtotal</th>}
									</tr>
								</thead>
								<tbody>
									{t.items.map((i) => {
										const system = isPending ? Number(i.available) : (i.systemQty ?? 0);
										const diff = (i.countedQty ?? 0) - system;
										const short = isPending && t.type !== "opname" && Number(i.available) < i.quantity;
										return (
											<tr key={i.id} className="border-b last:border-0">
												<td className="px-4 py-2.5">
													<Link href={`/products/${i.productId}`} className="hover:underline">
														{i.name}
													</Link>
													<span className="block font-mono text-xs text-muted-foreground">{i.sku}</span>
												</td>
												{t.type === "opname" ? (
													<>
														<td className="px-4 py-2.5 text-right text-muted-foreground tabular-nums">{formatNumber(system)}</td>
														<td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(i.countedQty ?? 0)}</td>
														<td className={cn("px-4 py-2.5 text-right font-medium tabular-nums", diff > 0 && "text-emerald-700", diff < 0 && "text-red-600")}>
															{diff > 0 ? `+${diff}` : diff}
														</td>
													</>
												) : (
													<>
														{isPending && (
															<td className={cn("px-4 py-2.5 text-right tabular-nums", short ? "font-medium text-red-600" : "text-muted-foreground")}>
																{formatNumber(Number(i.available))}
															</td>
														)}
														<td className="px-4 py-2.5 text-right font-medium tabular-nums">
															{formatNumber(i.quantity)} <span className="text-xs font-normal text-muted-foreground">{i.unit}</span>
														</td>
													</>
												)}
												{showCost && <td className="px-4 py-2.5 text-right text-muted-foreground tabular-nums">{i.unitCost ? formatIDR(Number(i.unitCost)) : "—"}</td>}
												{showCost && t.type !== "opname" && (
													<td className="px-4 py-2.5 text-right tabular-nums">{i.unitCost ? formatIDR(i.quantity * Number(i.unitCost)) : "—"}</td>
												)}
											</tr>
										);
									})}
								</tbody>
								{showCost && t.type !== "opname" && total > 0 && (
									<tfoot>
										<tr className="border-t font-medium">
											<td className="px-4 py-2.5" colSpan={isPending ? 4 : 3}>
												Total
											</td>
											<td className="px-4 py-2.5 text-right tabular-nums">{formatIDR(total)}</td>
										</tr>
									</tfoot>
								)}
							</table>
						</div>
					</section>
				</div>

				<aside className="space-y-4">
					{isPending && can.approve(user.role) && <DecisionPanel id={t.id} number={t.number} isOwn={t.createdById === user.id} />}
					{isPending && !can.approve(user.role) && (
						<p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
							Waiting for a manager. Switch to <b>Manager</b> from the top-right menu to approve it.
						</p>
					)}

					<section className="rounded-2xl border bg-background p-4">
						<h2 className="text-sm font-semibold">Timeline</h2>
						<ol className="mt-4 space-y-4">
							{timeline.map((e, i) => (
								<li key={i} className="relative flex gap-3 pl-1">
									{i < timeline.length - 1 && <span className="absolute top-4 bottom-[-1.25rem] left-[0.6rem] w-px bg-border" />}
									<span className={cn("relative mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ring-background", e.tone)} />
									<span className="text-sm">
										<span className="block font-medium">{e.label}</span>
										<span className="text-xs text-muted-foreground">
											{[e.by, e.at && formatDateTime(e.at)].filter(Boolean).join(" · ") || "—"}
										</span>
									</span>
								</li>
							))}
						</ol>
					</section>
				</aside>
			</div>
		</>
	);
}
