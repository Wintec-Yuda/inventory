import { ChevronLeft, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StockBadge, TypeBadge } from "@/components/app/badges";
import { AskCopilotLink } from "@/components/app/copilot-links";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";
import { can } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth";
import { getProduct, getStockCard } from "@/server/queries/inventory";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ wh?: string }> };

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { id } = await params;
	const data = isUuid(id) ? await getProduct(id) : null;
	return { title: data?.product.name ?? (await getI18n()).t.nav.products };
}

export default async function ProductPage({ params, searchParams }: Props) {
	const [{ id }, { wh }, user] = await Promise.all([params, searchParams, requireUser()]);
	if (!isUuid(id)) notFound();
	const data = await getProduct(id);
	if (!data) notFound();
	const { product: p, levels } = data;
	const warehouse = levels.find((l) => l.warehouseId === wh);
	const [card, { t, f }] = await Promise.all([getStockCard(id, warehouse?.warehouseId), getI18n()]);
	const P = t.product;

	const total = levels.reduce((a, l) => a + l.quantity, 0);
	const value = levels.reduce((a, l) => a + l.stockValue, 0);

	return (
		<>
			<Link href="/products" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
				<ChevronLeft className="size-4" /> {P.back}
			</Link>

			<div className="mb-6 flex flex-wrap items-start justify-between gap-4">
				<div>
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="text-2xl font-semibold tracking-tight">{p.name}</h1>
						{p.archivedAt ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{t.stockBadge.archived}</span> : <StockBadge qty={total} min={p.minStock} />}
					</div>
					<p className="mt-1 text-sm text-muted-foreground">
						<span className="font-mono">{p.sku}</span>
						{p.barcode && <> · {P.barcode} {p.barcode}</>} · {p.category}
					</p>
					{!p.archivedAt && <AskCopilotLink role={user.role} q={t.copilot.productPrompt(p.sku, p.name)} label={t.copilot.productCta} className="mt-2" />}
				</div>
				{can.manageMasterData(user.role) && (
					<Link href={`/products/${p.id}/edit`} className={buttonVariants({ variant: "outline", size: "lg" })}>
						<Pencil className="size-4" /> {P.edit}
					</Link>
				)}
			</div>

			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{[
					{ label: P.onHand, value: `${f.number(total)} ${p.unit}`, hint: P.minimum(f.number(p.minStock), p.unit) },
					{ label: P.stockValue, value: f.idr(value), hint: P.movingAverage },
					{ label: P.defaultCost, value: f.idr(p.defaultCost), hint: P.perUnit(p.unit) },
					{ label: P.movements, value: f.number(card.length), hint: warehouse ? P.inWarehouse(warehouse.code) : P.allWarehouses },
				].map((k) => (
					<div key={k.label} className="rounded-2xl border bg-background p-4">
						<p className="text-sm text-muted-foreground">{k.label}</p>
						<p className="mt-1 text-xl font-semibold tabular-nums">{k.value}</p>
						<p className="mt-0.5 text-xs text-muted-foreground">{k.hint}</p>
					</div>
				))}
			</div>

			<section className="mt-4 rounded-2xl border bg-background">
				<h2 className="border-b px-4 py-3 text-sm font-semibold">{P.byWarehouse}</h2>
				<div className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
					{levels.map((l) => (
						<div key={l.warehouseId} className="p-4">
							<p className="text-sm font-medium">
								{l.name} <span className="font-mono text-xs text-muted-foreground">{l.code}</span>
							</p>
							<p className={cn("mt-1 text-2xl font-semibold tabular-nums", l.quantity === 0 && "text-muted-foreground")}>
								{f.number(l.quantity)} <span className="text-sm font-normal text-muted-foreground">{p.unit}</span>
							</p>
							<p className="text-xs text-muted-foreground">
								{P.avgCost(f.idr(l.avgCost), f.idr(l.stockValue))}
							</p>
						</div>
					))}
				</div>
			</section>

			<section className="mt-4 rounded-2xl border bg-background">
				<div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
					<h2 className="text-sm font-semibold">{P.stockCard}</h2>
					<nav className="flex gap-1 rounded-lg bg-muted p-0.5 text-xs">
						{[{ warehouseId: "", code: "All" }, ...levels].map((l) => (
							<Link
								key={l.code}
								href={l.warehouseId ? `?wh=${l.warehouseId}` : "?"}
								scroll={false}
								className={cn(
									"rounded-md px-2.5 py-1 font-medium",
									(warehouse?.warehouseId ?? "") === l.warehouseId ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
								)}
							>
								{l.warehouseId ? l.code : t.common.all}
							</Link>
						))}
					</nav>
				</div>
				<div className="overflow-x-auto">
					<table className="w-full text-sm">
						<thead>
							<tr className="border-b text-left text-xs text-muted-foreground">
								<th className="px-4 py-2.5 font-medium">{P.colDate}</th>
								<th className="px-4 py-2.5 font-medium">{P.colTransaction}</th>
								<th className="px-4 py-2.5 font-medium">{P.colType}</th>
								{!warehouse && <th className="px-4 py-2.5 font-medium">{P.colWhs}</th>}
								<th className="px-4 py-2.5 text-right font-medium">{P.colIn}</th>
								<th className="px-4 py-2.5 text-right font-medium">{P.colOut}</th>
								<th className="px-4 py-2.5 text-right font-medium">{P.colBalance}</th>
								<th className="hidden px-4 py-2.5 text-right font-medium md:table-cell">{P.colUnitCost}</th>
							</tr>
						</thead>
						<tbody>
							{card.map((m) => (
								<tr key={m.id} className="border-b last:border-0 hover:bg-muted/50">
									<td className="px-4 py-2 whitespace-nowrap text-muted-foreground">{f.dateTime(m.created_at)}</td>
									<td className="px-4 py-2">
										<Link href={`/transactions/${m.transaction_id}`} className="font-mono text-xs font-medium text-emerald-700 hover:underline">
											{m.number}
										</Link>
									</td>
									<td className="px-4 py-2">
										<TypeBadge type={m.type} />
									</td>
									{!warehouse && <td className="px-4 py-2 text-muted-foreground">{m.warehouse_code}</td>}
									<td className="px-4 py-2 text-right text-emerald-700 tabular-nums">{m.quantity > 0 ? `+${f.number(m.quantity)}` : ""}</td>
									<td className="px-4 py-2 text-right text-orange-600 tabular-nums">{m.quantity < 0 ? f.number(m.quantity) : ""}</td>
									<td className="px-4 py-2 text-right font-medium tabular-nums">{f.number(m.balance)}</td>
									<td className="hidden px-4 py-2 text-right text-muted-foreground tabular-nums md:table-cell">{f.idr(m.unitCost)}</td>
								</tr>
							))}
						</tbody>
					</table>
					{card.length === 0 && <p className="px-4 py-12 text-center text-sm text-muted-foreground">{P.noMovements}</p>}
				</div>
			</section>
		</>
	);
}
