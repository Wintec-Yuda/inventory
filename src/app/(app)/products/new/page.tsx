import type { Metadata } from "next";
import { AdminOnly } from "@/components/app/admin-only";
import { MasterForm } from "@/components/app/master-form";
import { PageHeader } from "@/components/app/page-header";
import { saveProduct } from "@/server/actions/master";
import { requireUser } from "@/server/auth";
import { getLookups } from "@/server/queries/inventory";
import { productFields } from "../product-fields";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
	const user = await requireUser();
	if (user.role !== "admin") return <AdminOnly />;
	const { categories } = await getLookups();

	return (
		<>
			<PageHeader title="Add product" description="Stock starts at zero — record a stock-in to add quantity." />
			<section className="max-w-2xl rounded-2xl border bg-background p-4 sm:p-6">
				<MasterForm action={saveProduct} fields={productFields(categories)} values={{ unit: "pcs", minStock: 10 }} submitLabel="Create product" cancelHref="/products" />
			</section>
		</>
	);
}
