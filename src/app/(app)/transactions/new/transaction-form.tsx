"use client";

import { AlertTriangle, Info, Loader2, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { TRANSACTION_ACTIONS } from "@/components/app/transaction-actions";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { APPROVAL_QTY_THRESHOLD, requiresApproval } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { createTransactionAction } from "@/server/actions/transactions";
import type { TransactionType } from "@/server/db/schema";

type Product = { id: string; sku: string; name: string; unit: string; defaultCost: number; byWarehouse: Record<string, number> };
type Props = {
	type: TransactionType;
	products: Product[];
	warehouses: { id: string; code: string; name: string }[];
	suppliers: { id: string; name: string }[];
};
type Line = { productId: string; quantity: string; unitCost: string; countedQty: string };

const field =
	"h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60";
const num = "h-9 w-24 rounded-md border bg-background px-2 text-right text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function TransactionForm({ type, products, warehouses, suppliers }: Props) {
	const router = useRouter();
	const [pending, start] = useTransition();
	const { t, f } = useI18n();
	const T = t.txForm;
	const typeLabel = t.types[type];
	// Default to the main warehouse; transfers go from it to the first branch.
	const main = warehouses.find((w) => w.code === "SBY") ?? warehouses[0];
	const [warehouseId, setWarehouseId] = useState(main?.id ?? "");
	const [toWarehouseId, setToWarehouseId] = useState(warehouses.find((w) => w.id !== main?.id)?.id ?? "");
	const [supplierId, setSupplierId] = useState("");
	const [note, setNote] = useState("");
	const [lines, setLines] = useState<Line[]>([]);
	const [query, setQuery] = useState("");
	const [pickerOpen, setPickerOpen] = useState(false);
	const searchRef = useRef<HTMLInputElement>(null);

	const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
	const available = (productId: string) => byId.get(productId)?.byWarehouse[warehouseId] ?? 0;
	const meta = TRANSACTION_ACTIONS.find((a) => a.type === type)!;

	const matches = useMemo(() => {
		const q = query.trim().toLowerCase();
		const chosen = new Set(lines.map((l) => l.productId));
		return products
			.filter((p) => !chosen.has(p.id) && (!q || `${p.sku} ${p.name}`.toLowerCase().includes(q)))
			.slice(0, 8);
	}, [products, query, lines]);

	const addProduct = (p: Product) => {
		setLines((ls) => [
			...ls,
			{ productId: p.id, quantity: "", unitCost: type === "in" ? String(p.defaultCost) : "", countedQty: type === "opname" ? String(p.byWarehouse[warehouseId] ?? 0) : "" },
		]);
		setQuery("");
		setPickerOpen(false);
		searchRef.current?.blur();
	};
	const update = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

	const totalQty = lines.reduce((a, l) => a + (Number(l.quantity) || 0), 0);
	const totalCost = lines.reduce((a, l) => a + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0), 0);
	const needsApproval = requiresApproval(type, totalQty);
	const shortages = type === "out" || type === "transfer" ? lines.filter((l) => (Number(l.quantity) || 0) > available(l.productId)) : [];

	const submit = (e: React.FormEvent) => {
		e.preventDefault();
		start(async () => {
			const res = await createTransactionAction({
				type,
				warehouseId,
				toWarehouseId: type === "transfer" ? toWarehouseId : undefined,
				supplierId: type === "in" && supplierId ? supplierId : undefined,
				note: note || undefined,
				lines: lines.map((l) => ({
					productId: l.productId,
					quantity: type === "opname" ? undefined : Number(l.quantity) || 0,
					unitCost: type === "in" && l.unitCost !== "" ? Number(l.unitCost) : undefined,
					countedQty: type === "opname" && l.countedQty !== "" ? Number(l.countedQty) : undefined,
				})),
			});
			if (!res.ok) {
				toast.error(res.error);
				return;
			}
			toast.success(
				res.data.status === "pending" ? T.sentForApproval(res.data.number) : T.posted(res.data.number),
			);
			router.push(`/transactions/${res.data.id}`);
		});
	};

	return (
		<form onSubmit={submit} className="grid gap-4 lg:grid-cols-[1fr_300px]">
			<div className="space-y-4">
				<section className="grid gap-4 rounded-2xl border bg-background p-4 sm:grid-cols-2 sm:p-5">
					<label className="space-y-1.5">
						<span className="text-sm font-medium">{type === "transfer" ? T.fromWarehouse : T.warehouse}</span>
						<select
							value={warehouseId}
							onChange={(e) => {
								setWarehouseId(e.target.value);
								if (type === "opname") setLines([]);
								if (type === "transfer" && e.target.value === toWarehouseId) setToWarehouseId(warehouses.find((w) => w.id !== e.target.value)?.id ?? "");
							}}
							className={field}
						>
							{warehouses.map((w) => (
								<option key={w.id} value={w.id}>
									{w.code} — {w.name}
								</option>
							))}
						</select>
						{type === "opname" && <span className="block text-xs text-muted-foreground">{T.clearsSheet}</span>}
					</label>

					{type === "transfer" && (
						<label className="space-y-1.5">
							<span className="text-sm font-medium">{T.toWarehouse}</span>
							<select value={toWarehouseId} onChange={(e) => setToWarehouseId(e.target.value)} className={field}>
								{warehouses
									.filter((w) => w.id !== warehouseId)
									.map((w) => (
										<option key={w.id} value={w.id}>
											{w.code} — {w.name}
										</option>
									))}
							</select>
						</label>
					)}

					{type === "in" && (
						<label className="space-y-1.5">
							<span className="text-sm font-medium">{T.supplier}</span>
							<select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={field}>
								<option value="">{t.common.none}</option>
								{suppliers.map((s) => (
									<option key={s.id} value={s.id}>
										{s.name}
									</option>
								))}
							</select>
						</label>
					)}

					<label className={cn("space-y-1.5", (type === "out" || type === "opname") && "sm:col-span-1", type !== "out" && type !== "opname" && "sm:col-span-2")}>
						<span className="text-sm font-medium">
							{T.note} <span className="font-normal text-muted-foreground">{t.common.optional}</span>
						</span>
						<input
							value={note}
							onChange={(e) => setNote(e.target.value)}
							maxLength={500}
							placeholder={T.notePlaceholder[type]}
							className={field}
						/>
					</label>
				</section>

				<section className="rounded-2xl border bg-background">
					<div className="border-b p-3">
						<div className="relative">
							<Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
							<input
								ref={searchRef}
								value={query}
								onChange={(e) => {
									setQuery(e.target.value);
									setPickerOpen(true);
								}}
								onFocus={() => setPickerOpen(true)}
								onBlur={() => setTimeout(() => setPickerOpen(false), 150)}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										if (matches[0]) addProduct(matches[0]);
									}
									if (e.key === "Escape") setPickerOpen(false);
								}}
								placeholder={T.addProduct}
								className={cn(field, "pl-9")}
								aria-label={T.addProductLabel}
							/>
							{pickerOpen && matches.length > 0 && (
								<ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border bg-popover p-1 shadow-lg">
									{matches.map((p) => (
										<li key={p.id}>
											<button
												type="button"
												onMouseDown={(e) => e.preventDefault()}
												onClick={() => addProduct(p)}
												className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-muted"
											>
												<span className="min-w-0">
													<span className="block truncate">{p.name}</span>
													<span className="font-mono text-xs text-muted-foreground">{p.sku}</span>
												</span>
												<span className="shrink-0 text-xs text-muted-foreground tabular-nums">
													{T.inStockSuffix(f.number(p.byWarehouse[warehouseId] ?? 0), p.unit)}
												</span>
											</button>
										</li>
									))}
								</ul>
							)}
						</div>
					</div>

					{lines.length === 0 ? (
						<div className="px-4 py-14 text-center">
							<meta.icon className="mx-auto size-8 text-muted-foreground/50" />
							<p className="mt-2 text-sm text-muted-foreground">{T.emptyLines(typeLabel)}</p>
						</div>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead>
									<tr className="border-b text-left text-xs text-muted-foreground">
										<th className="px-4 py-2 font-medium">{T.colProduct}</th>
										<th className="px-3 py-2 text-right font-medium">{type === "opname" ? T.colSystem : T.colInStock}</th>
										{type === "opname" ? (
											<>
												<th className="px-3 py-2 text-right font-medium">{T.colCounted}</th>
												<th className="px-3 py-2 text-right font-medium">{T.colDifference}</th>
											</>
										) : (
											<th className="px-3 py-2 text-right font-medium">{T.colQuantity}</th>
										)}
										{type === "in" && <th className="px-3 py-2 text-right font-medium">{T.colUnitCost}</th>}
										<th className="w-10" />
									</tr>
								</thead>
								<tbody>
									{lines.map((l, i) => {
										const p = byId.get(l.productId)!;
										const have = available(l.productId);
										const short = (type === "out" || type === "transfer") && (Number(l.quantity) || 0) > have;
										const diff = type === "opname" && l.countedQty !== "" ? Number(l.countedQty) - have : null;
										return (
											<tr key={l.productId} className="border-b last:border-0">
												<td className="px-4 py-2">
													<span className="block">{p.name}</span>
													<span className="font-mono text-xs text-muted-foreground">{p.sku}</span>
												</td>
												<td className={cn("px-3 py-2 text-right text-muted-foreground tabular-nums", short && "font-medium text-red-600")}>
													{f.number(have)} <span className="text-xs">{p.unit}</span>
												</td>
												{type === "opname" ? (
													<>
														<td className="px-3 py-2 text-right">
															<input
																type="number"
																min={0}
																inputMode="numeric"
																value={l.countedQty}
																onChange={(e) => update(i, { countedQty: e.target.value })}
																className={num}
																aria-label={T.countedLabel(p.name)}
															/>
														</td>
														<td
															className={cn(
																"px-3 py-2 text-right font-medium tabular-nums",
																diff && diff > 0 && "text-emerald-700",
																diff && diff < 0 && "text-red-600",
															)}
														>
															{diff == null ? "—" : diff > 0 ? `+${diff}` : diff}
														</td>
													</>
												) : (
													<td className="px-3 py-2 text-right">
														<input
															type="number"
															min={1}
															inputMode="numeric"
															value={l.quantity}
															onChange={(e) => update(i, { quantity: e.target.value })}
															className={cn(num, short && "border-red-400 focus-visible:ring-red-200")}
															aria-label={T.qtyLabel(p.name)}
															aria-invalid={short}
															autoFocus={i === lines.length - 1}
														/>
													</td>
												)}
												{type === "in" && (
													<td className="px-3 py-2 text-right">
														<input
															type="number"
															min={0}
															step={100}
															inputMode="numeric"
															value={l.unitCost}
															onChange={(e) => update(i, { unitCost: e.target.value })}
															className={cn(num, "w-28")}
															aria-label={T.costLabel(p.name)}
														/>
													</td>
												)}
												<td className="pr-3">
													<button
														type="button"
														onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
														className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-red-600"
														aria-label={T.remove(p.name)}
													>
														<Trash2 className="size-4" />
													</button>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					)}
				</section>
			</div>

			<aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
				<section className="rounded-2xl border bg-background p-4">
					<h2 className="text-sm font-semibold">{T.summary}</h2>
					<dl className="mt-3 space-y-2 text-sm">
						<div className="flex justify-between">
							<dt className="text-muted-foreground">{T.products}</dt>
							<dd className="tabular-nums">{lines.length}</dd>
						</div>
						{type !== "opname" && (
							<div className="flex justify-between">
								<dt className="text-muted-foreground">{T.totalUnits}</dt>
								<dd className="tabular-nums">{f.number(totalQty)}</dd>
							</div>
						)}
						{type === "in" && (
							<div className="flex justify-between">
								<dt className="text-muted-foreground">{T.totalCost}</dt>
								<dd className="tabular-nums">{f.idr(totalCost)}</dd>
							</div>
						)}
					</dl>

					{shortages.length > 0 ? (
						<p className="mt-4 flex gap-2 rounded-lg bg-red-50 p-2.5 text-xs text-red-800">
							<AlertTriangle className="size-4 shrink-0" />
							{T.shortage(shortages.length)}
						</p>
					) : needsApproval ? (
						<p className="mt-4 flex gap-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
							<Info className="size-4 shrink-0" />
							{type === "opname"
								? T.needsApprovalCount
								: T.needsApprovalOut(APPROVAL_QTY_THRESHOLD)}
						</p>
					) : (
						<p className="mt-4 flex gap-2 rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-900">
							<Info className="size-4 shrink-0" />
							{type === "out" ? T.postsNowOut(APPROVAL_QTY_THRESHOLD) : T.postsNow}
						</p>
					)}

					<Button type="submit" size="lg" className="mt-4 w-full bg-emerald-600 text-white hover:bg-emerald-700" disabled={pending || lines.length === 0}>
						{pending && <Loader2 className="size-4 animate-spin" />}
						{needsApproval ? T.submitApproval : T.post(typeLabel)}
					</Button>
				</section>
			</aside>
		</form>
	);
}
