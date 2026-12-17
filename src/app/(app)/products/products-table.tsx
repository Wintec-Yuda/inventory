"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { StockBadge } from "@/components/app/badges";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { ProductWithStock } from "@/server/queries/inventory";

type Props = {
	products: ProductWithStock[];
	categories: { id: string; name: string }[];
	warehouses: { id: string; code: string }[];
};

const selectClass =
	"h-9 rounded-lg border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function ProductsTable({ products, categories, warehouses }: Props) {
	const params = useSearchParams();
	const { t, f } = useI18n();
	const P = t.products;
	const router = useRouter();
	const pathname = usePathname();
	const [q, setQ] = useState(params.get("q") ?? "");
	const category = params.get("category") ?? "";
	const stock = params.get("stock") ?? "";
	const archived = params.get("archived") === "1";

	const setParam = (key: string, value: string) => {
		const next = new URLSearchParams(params);
		if (value) next.set(key, value);
		else next.delete(key);
		router.replace(`${pathname}?${next}`, { scroll: false });
	};

	const rows = useMemo(() => {
		const needle = q.trim().toLowerCase();
		return products.filter((p) => {
			if (!archived && p.archivedAt) return false;
			if (archived && !p.archivedAt) return false;
			if (category && p.categoryId !== category) return false;
			if (stock === "low" && !(p.stock < p.minStock)) return false;
			if (stock === "out" && p.stock > 0) return false;
			if (needle && !`${p.sku} ${p.name} ${p.barcode ?? ""}`.toLowerCase().includes(needle)) return false;
			return true;
		});
	}, [products, q, category, stock, archived]);

	const exportHref = `/api/export/products?${new URLSearchParams({ ...(category && { category }), ...(stock && { stock }) })}`;

	return (
		<div className="rounded-2xl border bg-background">
			<div className="flex flex-wrap items-center gap-2 border-b p-3">
				<div className="relative min-w-48 flex-1">
					<Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
					<input
						value={q}
						onChange={(e) => setQ(e.target.value)}
						placeholder={P.search}
						className="h-9 w-full rounded-lg border bg-background pr-3 pl-8 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
					/>
				</div>
				<select aria-label={P.colCategory} value={category} onChange={(e) => setParam("category", e.target.value)} className={selectClass}>
					<option value="">{P.allCategories}</option>
					{categories.map((c) => (
						<option key={c.id} value={c.id}>
							{c.name}
						</option>
					))}
				</select>
				<select aria-label={P.colStatus} value={stock} onChange={(e) => setParam("stock", e.target.value)} className={selectClass}>
					<option value="">{P.anyStock}</option>
					<option value="low">{P.belowMin}</option>
					<option value="out">{P.outOfStock}</option>
				</select>
				<label className="flex items-center gap-1.5 px-1 text-sm text-muted-foreground">
					<input type="checkbox" checked={archived} onChange={(e) => setParam("archived", e.target.checked ? "1" : "")} />
					{P.archived}
				</label>
				<a href={exportHref} className="ml-auto h-9 rounded-lg border px-3 text-sm leading-9 font-medium hover:bg-muted">
					{t.common.exportCsv}
				</a>
			</div>

			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b text-left text-xs text-muted-foreground">
							<th className="px-4 py-2.5 font-medium">{P.colProduct}</th>
							<th className="hidden px-4 py-2.5 font-medium md:table-cell">{P.colCategory}</th>
							{warehouses.map((w) => (
								<th key={w.id} className="hidden px-3 py-2.5 text-right font-medium lg:table-cell">
									{w.code}
								</th>
							))}
							<th className="px-4 py-2.5 text-right font-medium">{P.colTotal}</th>
							<th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">{P.colMin}</th>
							<th className="hidden px-4 py-2.5 text-right font-medium xl:table-cell">{P.colValue}</th>
							<th className="px-4 py-2.5 font-medium">{P.colStatus}</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((p) => (
							<tr key={p.id} className="group border-b last:border-0 hover:bg-muted/50">
								<td className="px-4 py-2.5">
									<Link href={`/products/${p.id}`} className="block">
										<span className="block font-medium group-hover:underline">{p.name}</span>
										<span className="font-mono text-xs text-muted-foreground">{p.sku}</span>
									</Link>
								</td>
								<td className="hidden px-4 py-2.5 text-muted-foreground md:table-cell">{p.category}</td>
								{warehouses.map((w) => (
									<td key={w.id} className="hidden px-3 py-2.5 text-right text-muted-foreground tabular-nums lg:table-cell">
										{f.number(p.byWarehouse[w.id] ?? 0)}
									</td>
								))}
								<td className={cn("px-4 py-2.5 text-right font-semibold tabular-nums", p.stock < p.minStock && "text-orange-600", p.stock <= 0 && "text-red-600")}>
									{f.number(p.stock)} <span className="text-xs font-normal text-muted-foreground">{p.unit}</span>
								</td>
								<td className="hidden px-4 py-2.5 text-right text-muted-foreground tabular-nums sm:table-cell">{f.number(p.minStock)}</td>
								<td className="hidden px-4 py-2.5 text-right tabular-nums xl:table-cell">{f.idr(p.stockValue)}</td>
								<td className="px-4 py-2.5">
									{p.archivedAt ? <span className="text-xs text-muted-foreground">{t.stockBadge.archived}</span> : <StockBadge qty={p.stock} min={p.minStock} />}
								</td>
							</tr>
						))}
					</tbody>
				</table>
				{rows.length === 0 && <p className="px-4 py-12 text-center text-sm text-muted-foreground">{P.empty}</p>}
			</div>
			<p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
				{P.countOf(rows.length, products.filter((p) => !p.archivedAt).length)}
			</p>
		</div>
	);
}
