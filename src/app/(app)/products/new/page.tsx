import { AdminOnly } from "@/components/app/admin-only";
import { MasterForm } from "@/components/app/master-form";
import { PageHeader } from "@/components/app/page-header";
import { getI18n, pageTitle } from "@/i18n/server";
import { saveProduct } from "@/server/actions/master";
import { requireUser } from "@/server/auth";
import { getLookups } from "@/server/queries/inventory";
import { productFields } from "../product-fields";

export const generateMetadata = pageTitle((t) => t.productForm.addTitle);

export default async function NewProductPage() {
	const user = await requireUser();
	if (user.role !== "admin") return <AdminOnly />;
	const [{ categories }, { t }] = await Promise.all([getLookups(), getI18n()]);

	return (
		<>
			<PageHeader title={t.productForm.addTitle} description={t.productForm.addSubtitle} />
			<section className="max-w-2xl rounded-2xl border bg-background p-4 sm:p-6">
				<MasterForm action={saveProduct} fields={productFields(t, categories)} values={{ unit: "pcs", minStock: 10 }} submitLabel={t.productForm.create} cancelHref="/products" />
			</section>
		</>
	);
}
