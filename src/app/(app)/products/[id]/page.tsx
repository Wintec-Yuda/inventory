import { ChevronLeft, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StockBadge, TypeBadge } from "@/components/app/badges";
import { buttonVariants } from "@/components/ui/button";
import { formatDateTime, formatIDR, formatNumber } from "@/lib/format";
import { can } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth";
import { getProduct, getStockCard } from "@/server/queries/inventory";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ wh?: string }> };

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { id } = await params;
	const data = isUuid(id) ? await getProduct(id) : null;
	return { title: data?.product.name ?? "Product" };
}

export default async function ProductPage({ params, searchParams }: Props) {
	const [{ id }, { wh }, user] = await Promise.all([params, searchParams, requireUser()]);
	if (!isUuid(id)) notFound();
	const data = await getProduct(id);
	if (!data) notFound();
	const { product: p, levels } = data;
	const warehouse = levels.find((l) => l.warehouseId === wh);
	const card = await getStockCard(id, warehouse?.warehouseId);

	const total = levels.reduce((a, l) => a + l.quantity, 0);
	const value = levels.reduce((a, l) => a + l.stockValue, 0);

	return (
		<>
			<Link href="/products" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
				<ChevronLeft className="size-4" /> Products
			</Link>

			<div className="mb-6 flex flex-wrap items-start justify-between gap-4">
				<div>
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="text-2xl font-semibold tracking-tight">{p.name}</h1>
						{p.archivedAt ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs">Archived</span> : <StockBadge qty={total} min={p.minStock} />}
					</div>
					<p className="mt-1 text-sm text-muted-foreground">
						<span className="font-mono">{p.sku}</span>
						{p.barcode && <> · Barcode {p.barcode}</>} · {p.category}
					</p>
				</div>
				{can.manageMasterData(user.role) && (
					<Link href={`/products/${p.id}/edit`} className={buttonVariants({ variant: "outline", size: "lg" })}>
						<Pencil className="size-4" /> Edit
					</Link>
				)}
			</div>

			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{[
					{ label: "On hand", value: `${formatNumber(total)} ${p.unit}`, hint: `Minimum ${formatNumber(p.minStock)} ${p.unit}` },
					{ label: "Stock value", value: formatIDR(value), hint: "Moving-average cost" },
					{ label: "Default cost", value: formatIDR(p.defaultCost), hint: `per ${p.unit}` },
					{ label: "Movements", value: formatNumber(card.length), hint: warehouse ? `in ${warehouse.code}` : "all warehouses" },
				].map((k) => (
					<div key={k.label} className="rounded-2xl border bg-background p-4">
						<p className="text-sm text-muted-foreground">{k.label}</p>
						<p className="mt-1 text-xl font-semibold tabular-nums">{k.value}</p>
						<p className="mt-0.5 text-xs text-muted-foreground">{k.hint}</p>
					</div>
				))}
			</div>

			<section className="mt-4 rounded-2xl border bg-background">
				<h2 className="border-b px-4 py-3 text-sm font-semibold">Stock by warehouse</h2>
				<div className="grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
					{levels.map((l) => (
						<div key={l.warehouseId} className="p-4">
							<p className="text-sm font-medium">
								{l.name} <span className="font-mono text-xs text-muted-foreground">{l.code}</span>
							</p>
							<p className={cn("mt-1 text-2xl font-semibold tabular-nums", l.quantity === 0 && "text-muted-foreground")}>
								{formatNumber(l.quantity)} <span className="text-sm font-normal text-muted-foreground">{p.unit}</span>
							</p>
							<p className="text-xs text-muted-foreground">
								Avg cost {formatIDR(l.avgCost)} · {formatIDR(l.stockValue)}
							</p>
						</div>
					))}
				</div>
			</section>

			<section className="mt-4 rounded-2xl border bg-background">
				<div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
					<h2 className="text-sm font-semibold">Stock card</h2>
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
								{l.code}
							</Link>
						))}
					</nav>
				</div>
				<div className="overflow-x-auto">
					<table className="w-full text-sm">
						<thead>
							<tr className="border-b text-left text-xs text-muted-foreground">
								<th className="px-4 py-2.5 font-medium">Date</th>
								<th className="px-4 py-2.5 font-medium">Transaction</th>
								<th className="px-4 py-2.5 font-medium">Type</th>
								{!warehouse && <th className="px-4 py-2.5 font-medium">Whs</th>}
								<th className="px-4 py-2.5 text-right font-medium">In</th>
								<th className="px-4 py-2.5 text-right font-medium">Out</th>
								<th className="px-4 py-2.5 text-right font-medium">Balance</th>
								<th className="hidden px-4 py-2.5 text-right font-medium md:table-cell">Unit cost</th>
							</tr>
						</thead>
						<tbody>
							{card.map((m) => (
								<tr key={m.id} className="border-b last:border-0 hover:bg-muted/50">
									<td className="px-4 py-2 whitespace-nowrap text-muted-foreground">{formatDateTime(m.created_at)}</td>
									<td className="px-4 py-2">
										<Link href={`/transactions/${m.transaction_id}`} className="font-mono text-xs font-medium text-emerald-700 hover:underline">
											{m.number}
										</Link>
									</td>
									<td className="px-4 py-2">
										<TypeBadge type={m.type} />
									</td>
									{!warehouse && <td className="px-4 py-2 text-muted-foreground">{m.warehouse_code}</td>}
									<td className="px-4 py-2 text-right text-emerald-700 tabular-nums">{m.quantity > 0 ? `+${formatNumber(m.quantity)}` : ""}</td>
									<td className="px-4 py-2 text-right text-orange-600 tabular-nums">{m.quantity < 0 ? formatNumber(m.quantity) : ""}</td>
									<td className="px-4 py-2 text-right font-medium tabular-nums">{formatNumber(m.balance)}</td>
									<td className="hidden px-4 py-2 text-right text-muted-foreground tabular-nums md:table-cell">{formatIDR(m.unitCost)}</td>
								</tr>
							))}
						</tbody>
					</table>
					{card.length === 0 && <p className="px-4 py-12 text-center text-sm text-muted-foreground">No movements yet.</p>}
				</div>
			</section>
		</>
	);
}
