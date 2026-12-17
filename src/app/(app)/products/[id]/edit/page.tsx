import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminOnly } from "@/components/app/admin-only";
import { MasterForm } from "@/components/app/master-form";
import { PageHeader } from "@/components/app/page-header";
import { saveProduct } from "@/server/actions/master";
import { requireUser } from "@/server/auth";
import { getLookups, getProduct } from "@/server/queries/inventory";
import { productFields } from "../../product-fields";
import { ArchiveButton } from "./archive-button";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
	const [{ id }, user] = await Promise.all([params, requireUser()]);
	if (user.role !== "admin") return <AdminOnly />;
	if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
	const [data, { categories }] = await Promise.all([getProduct(id), getLookups()]);
	if (!data) notFound();
	const p = data.product;

	return (
		<>
			<PageHeader title={`Edit ${p.name}`} description="Changes are recorded in the audit log." />
			<section className="max-w-2xl rounded-2xl border bg-background p-4 sm:p-6">
				<MasterForm action={saveProduct} fields={productFields(categories)} values={p} submitLabel="Save changes" cancelHref={`/products/${p.id}`} />
			</section>
			<section className="mt-4 max-w-2xl rounded-2xl border bg-background p-4 sm:p-6">
				<h2 className="text-sm font-semibold">{p.archivedAt ? "Archived" : "Archive"}</h2>
				<p className="mt-1 mb-4 text-sm text-muted-foreground">
					Products with history are never deleted. Archiving hides it from new transactions; its stock card stays available.
				</p>
				<ArchiveButton id={p.id} archived={!!p.archivedAt} />
			</section>
		</>
	);
}
