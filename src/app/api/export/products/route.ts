import { csvResponse, toCSV } from "@/lib/csv";
import { getI18n } from "@/i18n/server";
import { getCurrentUser } from "@/server/auth";
import { getLookups, listProductsWithStock } from "@/server/queries/inventory";

export async function GET(req: Request) {
	if (!(await getCurrentUser())) return new Response("Unauthorized", { status: 401 });
	const params = new URL(req.url).searchParams;
	const category = params.get("category");
	const stock = params.get("stock");

	const [products, { warehouses }, { t }] = await Promise.all([listProductsWithStock(), getLookups(), getI18n()]);
	const head = t.csv.products;
	const rows = products.filter(
		(p) =>
			!p.archivedAt &&
			(!category || p.categoryId === category) &&
			(stock !== "low" || p.stock < p.minStock) &&
			(stock !== "out" || p.stock <= 0),
	);

	const body = toCSV(
		[...head.slice(0, 5), ...warehouses.map((w) => t.csv.stockIn(w.code)), ...head.slice(5)],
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
