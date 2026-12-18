import "server-only";
import { sql } from "drizzle-orm";
import { db } from "../db";

/**
 * Read models for Gudangku Copilot. Products are keyed by SKU, warehouses by code and suppliers by
 * name: those survive the nightly demo reset, the UUIDs do not. Every list is capped so the
 * answers stay small enough for an LLM context.
 */

// drizzle expands a JS array inside sql`` into ($1, $2, …): use `in ${array}`, never `= any(${array})`.
const rows = async <T>(q: ReturnType<typeof sql>) => (await db.execute(q)) as unknown as T[];

export async function catalog() {
	const [warehouses, suppliers, categories] = await Promise.all([
		rows<{ code: string; name: string }>(sql`select code, name from warehouses order by code`),
		rows<{ name: string; contact: string | null }>(sql`select name, contact_name as contact from suppliers order by name`),
		rows<{ name: string; products: number }>(sql`
			select c.name, count(p.id)::int as products
			from categories c left join products p on p.category_id = c.id and p.archived_at is null
			group by c.id order by c.name`),
	]);
	return { warehouses, suppliers, categories };
}

export type StockFilter = { q?: string; warehouse?: string; category?: string; belowMin?: boolean; limit: number };

/** Products with their stock per warehouse. `belowMin` uses the same rule as Gudangku: total stock < min_stock. */
export async function stock(f: StockFilter) {
	const q = f.q ? `%${f.q.replace(/[%_\\]/g, "\\$&")}%` : null;
	const list = await rows<{
		sku: string;
		name: string;
		category: string;
		unit: string;
		min_stock: number;
		total: number;
		per_warehouse: Record<string, number> | null;
		avg_cost: number | null;
	}>(sql`
		with levels as (
			select sl.product_id, w.code, sl.quantity, sl.stock_value
			from stock_levels sl join warehouses w on w.id = sl.warehouse_id
		)
		select p.sku, p.name, c.name as category, p.unit, p.min_stock,
			coalesce(sum(l.quantity), 0)::int as total,
			jsonb_object_agg(l.code, l.quantity) filter (where l.code is not null) as per_warehouse,
			round(sum(l.stock_value) / nullif(sum(l.quantity), 0), 0)::float8 as avg_cost
		from products p
		join categories c on c.id = p.category_id
		left join levels l on l.product_id = p.id
		where p.archived_at is null
			and (${q}::text is null or p.name ilike ${q} or p.sku ilike ${q})
			and (${f.category ?? null}::text is null or c.name ilike ${f.category ?? null})
		group by p.id, c.name
		having (${f.belowMin ?? false} = false or coalesce(sum(l.quantity), 0) < p.min_stock)
			-- a warehouse filter on a plain stock query lists what that warehouse holds; low-stock stays company-wide
			and (${f.warehouse ?? null}::text is null or ${f.belowMin ?? false} or coalesce(sum(l.quantity) filter (where l.code = ${f.warehouse ?? null}), 0) > 0)
		order by ${f.belowMin ? sql`coalesce(sum(l.quantity), 0)::float / nullif(p.min_stock, 0)` : sql`p.sku`}
		limit ${f.limit}`);

	return list.map((r) => {
		const perWarehouse = r.per_warehouse ?? {};
		return {
			sku: r.sku,
			name: r.name,
			category: r.category,
			unit: r.unit,
			minStock: r.min_stock,
			total: r.total,
			...(f.warehouse && { inWarehouse: perWarehouse[f.warehouse] ?? 0 }),
			perWarehouse,
			avgCost: r.avg_cost,
			shortfall: Math.max(0, r.min_stock - r.total),
		};
	});
}

export async function stockValue(groupBy: "warehouse" | "category") {
	const group = groupBy === "warehouse" ? sql`w.code || ' — ' || w.name` : sql`c.name`;
	const list = await rows<{ group: string; value: number; units: number; products: number }>(sql`
		select ${group} as group,
			coalesce(sum(sl.stock_value), 0)::float8 as value,
			coalesce(sum(sl.quantity), 0)::int as units,
			count(distinct sl.product_id) filter (where sl.quantity > 0)::int as products
		from stock_levels sl
		join warehouses w on w.id = sl.warehouse_id
		join products p on p.id = sl.product_id
		join categories c on c.id = p.category_id
		group by 1 order by 2 desc`);
	return { groupBy, currency: "IDR", total: list.reduce((a, r) => a + r.value, 0), groups: list };
}

/** Units moved in a period, plus the products that moved most. Only posted transactions have movements. */
export async function movements(f: { days: number; type: "in" | "out"; warehouse?: string; limit: number }) {
	const wh = f.warehouse ?? null;
	const sign = f.type === "out" ? -1 : 1;
	const [[totals], top] = await Promise.all([
		rows<{ transactions: number; units: number }>(sql`
			select count(distinct t.id)::int as transactions, coalesce(sum(m.quantity) * ${sign}, 0)::int as units
			from stock_movements m
			join transactions t on t.id = m.transaction_id
			join warehouses w on w.id = m.warehouse_id
			where t.type = ${f.type}::transaction_type and m.created_at >= now() - make_interval(days => ${f.days})
				and (${wh}::text is null or w.code = ${wh})`),
		rows<{ sku: string; name: string; unit: string; units: number }>(sql`
			select p.sku, p.name, p.unit, (sum(m.quantity) * ${sign})::int as units
			from stock_movements m
			join transactions t on t.id = m.transaction_id
			join warehouses w on w.id = m.warehouse_id
			join products p on p.id = m.product_id
			where t.type = ${f.type}::transaction_type and m.created_at >= now() - make_interval(days => ${f.days})
				and (${wh}::text is null or w.code = ${wh})
			group by p.id order by 4 desc limit ${f.limit}`),
	]);
	return { type: f.type, days: f.days, warehouse: wh, ...totals, top };
}

/** Last posted stock-in per product: who supplied it, at what unit cost, and when. */
export async function supplierHistory(skus: string[]) {
	if (!skus.length) return [];
	const list = await rows<{ sku: string; name: string; unit: string; supplier: string | null; unit_cost: number | null; number: string | null; date: string | null; default_cost: number }>(sql`
		select p.sku, p.name, p.unit, last.supplier, last.unit_cost, last.number, last.date, p.default_cost::float8 as default_cost
		from products p
		left join lateral (
			select s.name as supplier, ti.unit_cost::float8 as unit_cost, t.number, to_char(t.posted_at at time zone 'Asia/Jakarta', 'YYYY-MM-DD') as date
			from transaction_items ti
			join transactions t on t.id = ti.transaction_id
			left join suppliers s on s.id = t.supplier_id
			where ti.product_id = p.id and t.type = 'in' and t.status = 'posted' and t.supplier_id is not null
			order by t.posted_at desc limit 1
		) last on true
		where p.sku in ${skus}
		order by p.sku`);
	return list.map((r) => ({
		sku: r.sku,
		name: r.name,
		unit: r.unit,
		lastSupplier: r.supplier,
		lastUnitCost: r.unit_cost,
		lastReceipt: r.number,
		lastDate: r.date,
		defaultCost: r.default_cost,
	}));
}

/** Resolves the keys the copilot uses into the ids createTransaction needs. */
export async function resolveReceipt(warehouseCode: string, supplierName: string, skus: string[]) {
	const [[wh], [sup], prods] = await Promise.all([
		rows<{ id: string }>(sql`select id from warehouses where code = ${warehouseCode}`),
		rows<{ id: string }>(sql`select id from suppliers where name = ${supplierName}`),
		rows<{ id: string; sku: string }>(sql`select id, sku from products where sku in ${skus} and archived_at is null`),
	]);
	return { warehouseId: wh?.id ?? null, supplierId: sup?.id ?? null, productIds: new Map(prods.map((p) => [p.sku, p.id])) };
}
