import { count, eq } from "drizzle-orm";
import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminOnly } from "@/components/app/admin-only";
import { DeleteButton } from "@/components/app/delete-button";
import { MasterForm } from "@/components/app/master-form";
import { PageHeader } from "@/components/app/page-header";
import { cn } from "@/lib/utils";
import { saveCategory } from "@/server/actions/master";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { categories, products } from "@/server/db/schema";

export const metadata: Metadata = { title: "Categories" };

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

	return (
		<>
			<PageHeader title="Categories" description="Group products for filtering and reports." />
			<div className="grid gap-4 lg:grid-cols-[1fr_380px]">
				<div className="overflow-x-auto rounded-2xl border bg-background">
					<table className="w-full text-sm">
						<thead>
							<tr className="border-b text-left text-xs text-muted-foreground">
								<th className="px-4 py-2.5 font-medium">Name</th>
								<th className="hidden px-4 py-2.5 font-medium sm:table-cell">Description</th>
								<th className="px-4 py-2.5 text-right font-medium">Products</th>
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
											<Link href={`?edit=${c.id}`} scroll={false} aria-label={`Edit ${c.name}`} className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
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
					<h2 className="mb-4 text-sm font-semibold">{editing ? `Edit ${editing.name}` : "New category"}</h2>
					<MasterForm
						key={editing?.id ?? "new"}
						action={saveCategory}
						values={editing}
						submitLabel={editing ? "Save changes" : "Add category"}
						cancelHref={editing ? "/master/categories" : undefined}
						fields={[
							{ name: "name", label: "Name", required: true, className: "sm:col-span-2" },
							{ name: "description", label: "Description", type: "textarea" },
						]}
					/>
				</section>
			</div>
		</>
	);
}
