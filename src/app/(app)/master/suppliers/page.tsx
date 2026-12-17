import { count, eq } from "drizzle-orm";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { AdminOnly } from "@/components/app/admin-only";
import { DeleteButton } from "@/components/app/delete-button";
import { MasterForm } from "@/components/app/master-form";
import { PageHeader } from "@/components/app/page-header";
import { getI18n, pageTitle } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { saveSupplier } from "@/server/actions/master";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { suppliers, transactions } from "@/server/db/schema";

export const generateMetadata = pageTitle((t) => t.nav.suppliers);

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
	const [user, { edit }] = await Promise.all([requireUser(), searchParams]);
	if (user.role !== "admin") return <AdminOnly />;

	const rows = await db
		.select({
			id: suppliers.id,
			name: suppliers.name,
			contactName: suppliers.contactName,
			phone: suppliers.phone,
			email: suppliers.email,
			address: suppliers.address,
			receipts: count(transactions.id),
		})
		.from(suppliers)
		.leftJoin(transactions, eq(transactions.supplierId, suppliers.id))
		.groupBy(suppliers.id)
		.orderBy(suppliers.name);
	const editing = rows.find((r) => r.id === edit);
	const { t } = await getI18n();
	const M = t.master.suppliers;

	return (
		<>
			<PageHeader title={M.title} description={M.subtitle} />
			<div className="grid gap-4 lg:grid-cols-[1fr_380px]">
				<div className="overflow-x-auto rounded-2xl border bg-background">
					<table className="w-full text-sm">
						<thead>
							<tr className="border-b text-left text-xs text-muted-foreground">
								<th className="px-4 py-2.5 font-medium">{M.colSupplier}</th>
								<th className="hidden px-4 py-2.5 font-medium md:table-cell">{M.colContact}</th>
								<th className="px-4 py-2.5 text-right font-medium">{M.colReceipts}</th>
								<th className="w-20" />
							</tr>
						</thead>
						<tbody>
							{rows.map((s) => (
								<tr key={s.id} className={cn("border-b last:border-0", s.id === edit && "bg-emerald-50/60")}>
									<td className="px-4 py-2.5">
										<span className="block font-medium">{s.name}</span>
										<span className="text-xs text-muted-foreground">{s.address ?? "—"}</span>
									</td>
									<td className="hidden px-4 py-2.5 md:table-cell">
										<span className="block">{s.contactName ?? "—"}</span>
										<span className="text-xs text-muted-foreground">{[s.phone, s.email].filter(Boolean).join(" · ")}</span>
									</td>
									<td className="px-4 py-2.5 text-right tabular-nums">{s.receipts}</td>
									<td className="px-2 py-1.5">
										<div className="flex justify-end">
											<Link href={`?edit=${s.id}`} scroll={false} aria-label={t.common.editLabel(s.name)} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
												<Pencil className="size-4" />
											</Link>
											{s.receipts === 0 && <DeleteButton entity="supplier" id={s.id} label={s.name} />}
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<section className="h-fit rounded-2xl border bg-background p-4 sm:p-5">
					<h2 className="mb-4 text-sm font-semibold">{editing ? t.master.editTitle(editing.name) : M.new}</h2>
					<MasterForm
						key={editing?.id ?? "new"}
						action={saveSupplier}
						values={editing}
						submitLabel={editing ? t.common.saveChanges : M.add}
						cancelHref={editing ? "/master/suppliers" : undefined}
						fields={[
							{ name: "name", label: M.name, required: true, className: "sm:col-span-2" },
							{ name: "contactName", label: M.contact },
							{ name: "phone", label: M.phone },
							{ name: "email", label: M.email, type: "email", className: "sm:col-span-2" },
							{ name: "address", label: M.address, type: "textarea" },
						]}
					/>
				</section>
			</div>
		</>
	);
}
