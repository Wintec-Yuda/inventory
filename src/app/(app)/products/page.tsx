import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/app/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getI18n, pageTitle } from "@/i18n/server";
import { can } from "@/lib/rules";
import { requireUser } from "@/server/auth";
import { getLookups, listProductsWithStock } from "@/server/queries/inventory";
import { ProductsTable } from "./products-table";

export const generateMetadata = pageTitle((t) => t.nav.products);

export default async function ProductsPage() {
	const user = await requireUser();
	const [products, lookups, { t }] = await Promise.all([listProductsWithStock(), getLookups(), getI18n()]);

	return (
		<>
			<PageHeader
				title={t.products.title}
				description={t.products.subtitle}
				actions={
					can.manageMasterData(user.role) && (
						<Link href="/products/new" className={buttonVariants({ variant: "outline", size: "lg" })}>
							<Plus className="size-4" /> {t.products.add}
						</Link>
					)
				}
			/>
			<Suspense>
				<ProductsTable products={products} categories={lookups.categories} warehouses={lookups.warehouses} />
			</Suspense>
		</>
	);
}
