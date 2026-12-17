import { asc, eq, sql } from "drizzle-orm";
import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminOnly } from "@/components/app/admin-only";
import { DeleteButton } from "@/components/app/delete-button";
import { MasterForm } from "@/components/app/master-form";
import { PageHeader } from "@/components/app/page-header";
import { formatIDRCompact, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { saveWarehouse } from "@/server/actions/master";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { stockLevels, warehouses } from "@/server/db/schema";

export const metadata: Metadata = { title: "Warehouses" };

export default async function WarehousesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
	const [user, { edit }] = await Promise.all([requireUser(), searchParams]);
	if (user.role !== "admin") return <AdminOnly />;

	const rows = await db
		.select({
			id: warehouses.id,
			code: warehouses.code,
			name: warehouses.name,
			address: warehouses.address,
			units: sql<number>`coalesce(sum(${stockLevels.quantity}), 0)::int`,
			value: sql<number>`coalesce(sum(${stockLevels.stockValue}), 0)::float8`,
			used: sql<boolean>`exists (select 1 from transactions t where t.warehouse_id = ${warehouses.id} or t.to_warehouse_id = ${warehouses.id})`,
		})
		.from(warehouses)
		.leftJoin(stockLevels, eq(stockLevels.warehouseId, warehouses.id))
		.groupBy(warehouses.id)
		.orderBy(asc(warehouses.code));
	const editing = rows.find((r) => r.id === edit);

	return (
		<>
			<PageHeader title="Warehouses" description="Stock is tracked separately for each warehouse." />
			<div className="grid gap-4 lg:grid-cols-[1fr_380px]">
				<div className="overflow-x-auto rounded-2xl border bg-background">
					<table className="w-full text-sm">
						<thead>
							<tr className="border-b text-left text-xs text-muted-foreground">
								<th className="px-4 py-2.5 font-medium">Warehouse</th>
								<th className="px-4 py-2.5 text-right font-medium">Units</th>
								<th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Value</th>
								<th className="w-20" />
							</tr>
						</thead>
						<tbody>
							{rows.map((w) => (
								<tr key={w.id} className={cn("border-b last:border-0", w.id === edit && "bg-emerald-50/60")}>
									<td className="px-4 py-2.5">
										<span className="block font-medium">
											{w.name} <span className="font-mono text-xs text-muted-foreground">{w.code}</span>
										</span>
										<span className="text-xs text-muted-foreground">{w.address ?? "—"}</span>
									</td>
									<td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(w.units)}</td>
									<td className="hidden px-4 py-2.5 text-right tabular-nums sm:table-cell">{formatIDRCompact(w.value)}</td>
									<td className="px-2 py-1.5">
										<div className="flex justify-end">
											<Link href={`?edit=${w.id}`} scroll={false} aria-label={`Edit ${w.name}`} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
												<Pencil className="size-4" />
											</Link>
											{!w.used && <DeleteButton entity="warehouse" id={w.id} label={w.name} />}
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<section className="h-fit rounded-2xl border bg-background p-4 sm:p-5">
					<h2 className="mb-4 text-sm font-semibold">{editing ? `Edit ${editing.name}` : "New warehouse"}</h2>
					<MasterForm
						key={editing?.id ?? "new"}
						action={saveWarehouse}
						values={editing}
						submitLabel={editing ? "Save changes" : "Add warehouse"}
						cancelHref={editing ? "/master/warehouses" : undefined}
						fields={[
							{ name: "code", label: "Code", required: true, placeholder: "e.g. JKT", hint: "Short code shown in tables" },
							{ name: "name", label: "Name", required: true },
							{ name: "address", label: "Address", type: "textarea" },
						]}
					/>
				</section>
			</div>
		</>
	);
}
