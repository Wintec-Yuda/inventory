import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, Package, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DemoGuide } from "@/components/app/demo-guide";
import { MovementChart } from "@/components/app/movement-chart";
import { PageHeader } from "@/components/app/page-header";
import { TransactionsTable } from "@/components/app/transactions-table";
import { formatIDRCompact, formatNumber } from "@/lib/format";
import { can } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth";
import { getDashboard } from "@/server/queries/inventory";

export const metadata: Metadata = { title: "Dashboard" };

function Kpi({
	label,
	value,
	hint,
	icon: Icon,
	tone,
	href,
}: {
	label: string;
	value: string;
	hint?: string;
	icon: typeof Package;
	tone: string;
	href?: string;
}) {
	const body = (
		<div className="flex h-full items-start justify-between gap-3 rounded-2xl border bg-background p-4 transition hover:shadow-sm sm:p-5">
			<div className="min-w-0">
				<p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
				<p className="mt-1.5 text-xl font-semibold tracking-tight whitespace-nowrap tabular-nums sm:text-2xl">{value}</p>
				{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
			</div>
			<span className={cn("hidden size-9 shrink-0 place-items-center rounded-xl sm:grid", tone)}>
				<Icon className="size-4.5" />
			</span>
		</div>
	);
	return href ? <Link href={href}>{body}</Link> : body;
}

function Panel({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
	return (
		<section className={cn("rounded-2xl border bg-background", className)}>
			<div className="flex items-center justify-between gap-2 border-b px-4 py-3">
				<h2 className="text-sm font-semibold">{title}</h2>
				{action}
			</div>
			{children}
		</section>
	);
}

export default async function DashboardPage() {
	const user = await requireUser();
	const d = await getDashboard();
	const maxOut = Math.max(1, ...d.topOut.map((p) => p.qty));
	const totalValue = d.byWarehouse.reduce((a, w) => a + w.value, 0) || 1;

	return (
		<>
			<DemoGuide role={user.role} />
			<PageHeader title={`Good to see you, ${user.name.split(" ")[0]}`} description="Here's what is happening across your warehouses." />

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
				<Kpi label="Stock value" value={formatIDRCompact(d.stockValue)} hint="At moving-average cost" icon={Wallet} tone="bg-emerald-50 text-emerald-700" />
				<Kpi label="Active products" value={formatNumber(d.totalSkus)} hint="Across 3 warehouses" icon={Package} tone="bg-sky-50 text-sky-700" href="/products" />
				<Kpi
					label="Low stock"
					value={formatNumber(d.lowStock.length)}
					hint="Below minimum level"
					icon={AlertTriangle}
					tone="bg-orange-50 text-orange-700"
					href="/products?stock=low"
				/>
				<Kpi
					label="Awaiting approval"
					value={formatNumber(d.pendingCount)}
					hint={can.approve(user.role) ? "Review them now" : "Sent to managers"}
					icon={ClipboardCheck}
					tone="bg-amber-50 text-amber-700"
					href={can.approve(user.role) ? "/approvals" : "/transactions?status=pending"}
				/>
			</div>

			<div className="mt-4 grid gap-4 lg:grid-cols-3">
				<Panel
					title="Stock movement · last 30 days"
					className="lg:col-span-2"
					action={
						<div className="flex gap-4 text-xs text-muted-foreground">
							<span className="flex items-center gap-1">
								<ArrowDownToLine className="size-3.5 text-emerald-600" /> {formatNumber(d.week.inQty)} in / 7d
							</span>
							<span className="flex items-center gap-1">
								<ArrowUpFromLine className="size-3.5 text-orange-500" /> {formatNumber(d.week.outQty)} out / 7d
							</span>
						</div>
					}
				>
					<div className="p-3 sm:p-4">
						<MovementChart data={d.daily} />
					</div>
				</Panel>

				<Panel title="Top outgoing · 30 days">
					<ul className="space-y-3.5 p-4">
						{d.topOut.map((p, i) => (
							<li key={p.id}>
								<Link href={`/products/${p.id}`} className="group block">
									<div className="flex items-baseline justify-between gap-2 text-sm">
										<span className="truncate group-hover:underline">
											<span className="mr-2 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
											{p.name}
										</span>
										<span className="shrink-0 text-xs text-muted-foreground tabular-nums">
											{formatNumber(p.qty)} {p.unit}
										</span>
									</div>
									<div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
										<div className="h-full rounded-full bg-orange-400" style={{ width: `${(p.qty / maxOut) * 100}%` }} />
									</div>
								</Link>
							</li>
						))}
					</ul>
					<div className="border-t px-4 py-3">
						<p className="mb-2 text-xs font-medium text-muted-foreground">Stock value by warehouse</p>
						<div className="flex h-2 overflow-hidden rounded-full">
							{d.byWarehouse.map((w, i) => (
								<div
									key={w.code}
									title={`${w.name}: ${formatIDRCompact(w.value)}`}
									className={["bg-emerald-600", "bg-emerald-400", "bg-teal-200"][i % 3]}
									style={{ width: `${(w.value / totalValue) * 100}%` }}
								/>
							))}
						</div>
						<div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
							{d.byWarehouse.map((w, i) => (
								<span key={w.code} className="flex items-center gap-1.5">
									<span className={cn("size-2 rounded-full", ["bg-emerald-600", "bg-emerald-400", "bg-teal-200"][i % 3])} />
									{w.code} <span className="text-muted-foreground">{formatIDRCompact(w.value)}</span>
								</span>
							))}
						</div>
					</div>
				</Panel>
			</div>

			<div className="mt-4 grid gap-4 lg:grid-cols-3">
				<Panel
					title="Recent transactions"
					className="lg:col-span-2"
					action={
						<Link href="/transactions" className="text-xs font-medium text-emerald-700 hover:underline">
							View all
						</Link>
					}
				>
					<TransactionsTable rows={d.recent} compact />
				</Panel>

				<Panel
					title="Low stock"
					action={
						<Link href="/products?stock=low" className="text-xs font-medium text-emerald-700 hover:underline">
							View all
						</Link>
					}
				>
					{d.lowStock.length === 0 ? (
						<p className="px-4 py-10 text-center text-sm text-muted-foreground">Everything is above its minimum level.</p>
					) : (
						<ul className="divide-y">
							{d.lowStock.slice(0, 7).map((p) => (
								<li key={p.id}>
									<Link href={`/products/${p.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-muted/50">
										<span className="min-w-0">
											<span className="block truncate text-sm">{p.name}</span>
											<span className="font-mono text-xs text-muted-foreground">{p.sku}</span>
										</span>
										<span className="shrink-0 text-right">
											<span className={cn("block text-sm font-semibold tabular-nums", p.qty === 0 ? "text-red-600" : "text-orange-600")}>
												{formatNumber(p.qty)} {p.unit}
											</span>
											<span className="text-xs text-muted-foreground">min {formatNumber(p.minStock)}</span>
										</span>
									</Link>
								</li>
							))}
						</ul>
					)}
				</Panel>
			</div>
		</>
	);
}
