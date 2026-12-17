import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/app/page-header";
import { buttonVariants } from "@/components/ui/button";
import { can } from "@/lib/rules";
import { requireUser } from "@/server/auth";
import { getLookups, listProductsWithStock } from "@/server/queries/inventory";
import { ProductsTable } from "./products-table";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage() {
	const user = await requireUser();
	const [products, lookups] = await Promise.all([listProductsWithStock(), getLookups()]);

	return (
		<>
			<PageHeader
				title="Products"
				description="Live stock per warehouse, computed from the movement ledger."
				actions={
					can.manageMasterData(user.role) && (
						<Link href="/products/new" className={buttonVariants({ variant: "outline", size: "lg" })}>
							<Plus className="size-4" /> Add product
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
