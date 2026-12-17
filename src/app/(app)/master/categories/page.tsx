import { count, eq } from "drizzle-orm";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { AdminOnly } from "@/components/app/admin-only";
import { DeleteButton } from "@/components/app/delete-button";
import { MasterForm } from "@/components/app/master-form";
import { PageHeader } from "@/components/app/page-header";
import { getI18n, pageTitle } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { saveCategory } from "@/server/actions/master";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { categories, products } from "@/server/db/schema";

export const generateMetadata = pageTitle((t) => t.nav.categories);

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
	const [user, { edit }] = await Promise.all([requireUser(), searchParams]);
	if (user.role !== "admin") return <AdminOnly />;

	const rows = await db
		.select({ id: categories.id, name: categories.name, description: categories.description, products: count(products.id) })
		.from(categories)
		.leftJoin(products, eq(products.categoryId, categories.id))
		.groupBy(categories.id)
		.orderBy(categories.name);
	const editing = rows.find((r) => r.id === edit);
	const { t } = await getI18n();
	const M = t.master.categories;

	return (
		<>
			<PageHeader title={M.title} description={M.subtitle} />
			<div className="grid gap-4 lg:grid-cols-[1fr_380px]">
				<div className="overflow-x-auto rounded-2xl border bg-background">
					<table className="w-full text-sm">
						<thead>
							<tr className="border-b text-left text-xs text-muted-foreground">
								<th className="px-4 py-2.5 font-medium">{M.colName}</th>
								<th className="hidden px-4 py-2.5 font-medium sm:table-cell">{M.colDescription}</th>
								<th className="px-4 py-2.5 text-right font-medium">{M.colProducts}</th>
								<th className="w-20" />
							</tr>
						</thead>
						<tbody>
							{rows.map((c) => (
								<tr key={c.id} className={cn("border-b last:border-0", c.id === edit && "bg-emerald-50/60")}>
									<td className="px-4 py-2.5 font-medium">
										<Link href={`/products?category=${c.id}`} className="hover:underline">
											{c.name}
										</Link>
									</td>
									<td className="hidden px-4 py-2.5 text-muted-foreground sm:table-cell">{c.description ?? "—"}</td>
									<td className="px-4 py-2.5 text-right tabular-nums">{c.products}</td>
									<td className="px-2 py-1.5">
										<div className="flex justify-end">
											<Link href={`?edit=${c.id}`} scroll={false} aria-label={t.common.editLabel(c.name)} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
												<Pencil className="size-4" />
											</Link>
											{c.products === 0 && <DeleteButton entity="category" id={c.id} label={c.name} />}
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
						action={saveCategory}
						values={editing}
						submitLabel={editing ? t.common.saveChanges : M.add}
						cancelHref={editing ? "/master/categories" : undefined}
						fields={[
							{ name: "name", label: M.name, required: true, className: "sm:col-span-2" },
							{ name: "description", label: M.description, type: "textarea" },
						]}
					/>
				</section>
			</div>
		</>
	);
}
