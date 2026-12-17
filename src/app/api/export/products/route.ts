import { csvResponse, toCSV } from "@/lib/csv";
import { getCurrentUser } from "@/server/auth";
import { getLookups, listProductsWithStock } from "@/server/queries/inventory";

export async function GET(req: Request) {
	if (!(await getCurrentUser())) return new Response("Unauthorized", { status: 401 });
	const params = new URL(req.url).searchParams;
	const category = params.get("category");
	const stock = params.get("stock");

	const [products, { warehouses }] = await Promise.all([listProductsWithStock(), getLookups()]);
	const rows = products.filter(
		(p) =>
			!p.archivedAt &&
			(!category || p.categoryId === category) &&
			(stock !== "low" || p.stock < p.minStock) &&
			(stock !== "out" || p.stock <= 0),
	);

	const body = toCSV(
		["SKU", "Barcode", "Name", "Category", "Unit", ...warehouses.map((w) => `Stock ${w.code}`), "Total stock", "Min stock", "Stock value (IDR)"],
		rows.map((p) => [
			p.sku,
			p.barcode,
			p.name,
			p.category,
			p.unit,
			...warehouses.map((w) => p.byWarehouse[w.id] ?? 0),
			p.stock,
			p.minStock,
			Math.round(p.stockValue),
		]),
	);
	return csvResponse(`products-${new Date().toISOString().slice(0, 10)}.csv`, body);
}
