"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { StockBadge } from "@/components/app/badges";
import { formatIDR, formatNumber } from "@/lib/format";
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
						placeholder="Search SKU, name or barcode…"
						className="h-9 w-full rounded-lg border bg-background pr-3 pl-8 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
					/>
				</div>
				<select aria-label="Category" value={category} onChange={(e) => setParam("category", e.target.value)} className={selectClass}>
					<option value="">All categories</option>
					{categories.map((c) => (
						<option key={c.id} value={c.id}>
							{c.name}
						</option>
					))}
				</select>
				<select aria-label="Stock level" value={stock} onChange={(e) => setParam("stock", e.target.value)} className={selectClass}>
					<option value="">Any stock level</option>
					<option value="low">Below minimum</option>
					<option value="out">Out of stock</option>
				</select>
				<label className="flex items-center gap-1.5 px-1 text-sm text-muted-foreground">
					<input type="checkbox" checked={archived} onChange={(e) => setParam("archived", e.target.checked ? "1" : "")} />
					Archived
				</label>
				<a href={exportHref} className="ml-auto h-9 rounded-lg border px-3 text-sm leading-9 font-medium hover:bg-muted">
					Export CSV
				</a>
			</div>

			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b text-left text-xs text-muted-foreground">
							<th className="px-4 py-2.5 font-medium">Product</th>
							<th className="hidden px-4 py-2.5 font-medium md:table-cell">Category</th>
							{warehouses.map((w) => (
								<th key={w.id} className="hidden px-3 py-2.5 text-right font-medium lg:table-cell">
									{w.code}
								</th>
							))}
							<th className="px-4 py-2.5 text-right font-medium">Total</th>
							<th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Min</th>
							<th className="hidden px-4 py-2.5 text-right font-medium xl:table-cell">Value</th>
							<th className="px-4 py-2.5 font-medium">Status</th>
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
										{formatNumber(p.byWarehouse[w.id] ?? 0)}
									</td>
								))}
								<td className={cn("px-4 py-2.5 text-right font-semibold tabular-nums", p.stock < p.minStock && "text-orange-600", p.stock <= 0 && "text-red-600")}>
									{formatNumber(p.stock)} <span className="text-xs font-normal text-muted-foreground">{p.unit}</span>
								</td>
								<td className="hidden px-4 py-2.5 text-right text-muted-foreground tabular-nums sm:table-cell">{formatNumber(p.minStock)}</td>
								<td className="hidden px-4 py-2.5 text-right tabular-nums xl:table-cell">{formatIDR(p.stockValue)}</td>
								<td className="px-4 py-2.5">
									{p.archivedAt ? <span className="text-xs text-muted-foreground">Archived</span> : <StockBadge qty={p.stock} min={p.minStock} />}
								</td>
							</tr>
						))}
					</tbody>
				</table>
				{rows.length === 0 && <p className="px-4 py-12 text-center text-sm text-muted-foreground">No products match these filters.</p>}
			</div>
			<p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
				{rows.length} of {products.filter((p) => !p.archivedAt).length} products
			</p>
		</div>
	);
}
