import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../db";
import {
	categories,
	products,
	stockLevels,
	stockMovements,
	suppliers,
	transactionItems,
	transactions,
	users,
	warehouses,
	type TransactionStatus,
	type TransactionType,
} from "../db/schema";

const TZ = sql.raw(`'Asia/Jakarta'`);

/* ───────────── shared lookups ───────────── */

export async function getLookups() {
	const [whs, sups, cats] = await Promise.all([
		db.select().from(warehouses).orderBy(asc(warehouses.code)),
		db.select().from(suppliers).orderBy(asc(suppliers.name)),
		db.select().from(categories).orderBy(asc(categories.name)),
	]);
	return { warehouses: whs, suppliers: sups, categories: cats };
}

/* ───────────── dashboard ───────────── */

export async function getDashboard() {
	const productTotals = db
		.select({
			productId: stockLevels.productId,
			qty: sql<number>`sum(${stockLevels.quantity})::int`.as("qty"),
		})
		.from(stockLevels)
		.groupBy(stockLevels.productId)
		.as("pt");

	const [
		[skus],
		[value],
		lowStock,
		[week],
		daily,
		topOut,
		[pending],
		recent,
		byWarehouse,
	] = await Promise.all([
		db.select({ n: count() }).from(products).where(isNull(products.archivedAt)),
		db.select({ v: sql<number>`coalesce(sum(${stockLevels.stockValue}), 0)::float8` }).from(stockLevels),
		db
			.select({
				id: products.id,
				sku: products.sku,
				name: products.name,
				unit: products.unit,
				minStock: products.minStock,
				qty: sql<number>`coalesce(${productTotals.qty}, 0)`,
			})
			.from(products)
			.leftJoin(productTotals, eq(productTotals.productId, products.id))
			.where(and(isNull(products.archivedAt), sql`coalesce(${productTotals.qty}, 0) < ${products.minStock}`))
			.orderBy(sql`coalesce(${productTotals.qty}, 0)::float / nullif(${products.minStock}, 0)`),
		db
			.select({
				inQty: sql<number>`coalesce(sum(${stockMovements.quantity}) filter (where ${transactions.type} = 'in'), 0)::int`,
				outQty: sql<number>`coalesce(-sum(${stockMovements.quantity}) filter (where ${transactions.type} = 'out'), 0)::int`,
				inCount: sql<number>`count(distinct ${transactions.id}) filter (where ${transactions.type} = 'in')::int`,
				outCount: sql<number>`count(distinct ${transactions.id}) filter (where ${transactions.type} = 'out')::int`,
			})
			.from(stockMovements)
			.innerJoin(transactions, eq(transactions.id, stockMovements.transactionId))
			.where(sql`${stockMovements.createdAt} >= now() - interval '7 days'`),
		db.execute<{ day: string; in_qty: number; out_qty: number }>(sql`
			select to_char(d.day, 'YYYY-MM-DD') as day,
				coalesce(sum(m.quantity) filter (where t.type = 'in'), 0)::int as in_qty,
				coalesce(-sum(m.quantity) filter (where t.type = 'out'), 0)::int as out_qty
			from generate_series(
				(now() at time zone ${TZ})::date - 29,
				(now() at time zone ${TZ})::date,
				interval '1 day'
			) as d(day)
			left join stock_movements m on (m.created_at at time zone ${TZ})::date = d.day::date
			left join transactions t on t.id = m.transaction_id
			group by d.day
			order by d.day`),
		db
			.select({
				id: products.id,
				name: products.name,
				unit: products.unit,
				qty: sql<number>`(-sum(${stockMovements.quantity}))::int`,
			})
			.from(stockMovements)
			.innerJoin(transactions, eq(transactions.id, stockMovements.transactionId))
			.innerJoin(products, eq(products.id, stockMovements.productId))
			.where(and(eq(transactions.type, "out"), sql`${stockMovements.createdAt} >= now() - interval '30 days'`))
			.groupBy(products.id)
			.orderBy(desc(sql`sum(-${stockMovements.quantity})`))
			.limit(5),
		db.select({ n: count() }).from(transactions).where(eq(transactions.status, "pending")),
		listTransactions({ pageSize: 6 }).then((r) => r.rows),
		db
			.select({
				code: warehouses.code,
				name: warehouses.name,
				value: sql<number>`coalesce(sum(${stockLevels.stockValue}), 0)::float8`,
				units: sql<number>`coalesce(sum(${stockLevels.quantity}), 0)::int`,
			})
			.from(warehouses)
			.leftJoin(stockLevels, eq(stockLevels.warehouseId, warehouses.id))
			.groupBy(warehouses.id)
			.orderBy(asc(warehouses.code)),
	]);

	return {
		totalSkus: skus.n,
		stockValue: value.v,
		lowStock,
		week,
		daily: daily.map((d) => ({ day: d.day, in: Number(d.in_qty), out: Number(d.out_qty) })),
		topOut,
		pendingCount: pending.n,
		recent,
		byWarehouse,
	};
}

/* ───────────── products ───────────── */

export async function listProductsWithStock() {
	const [rows, levels] = await Promise.all([
		db
			.select({
				id: products.id,
				sku: products.sku,
				barcode: products.barcode,
				name: products.name,
				unit: products.unit,
				minStock: products.minStock,
				defaultCost: products.defaultCost,
				categoryId: products.categoryId,
				category: categories.name,
				archivedAt: products.archivedAt,
			})
			.from(products)
			.innerJoin(categories, eq(categories.id, products.categoryId))
			.orderBy(asc(products.sku)),
		db.select().from(stockLevels),
	]);

	const byProduct = new Map<string, { total: number; value: number; byWarehouse: Record<string, number> }>();
	for (const l of levels) {
		const entry = byProduct.get(l.productId) ?? { total: 0, value: 0, byWarehouse: {} };
		entry.total += l.quantity;
		entry.value += Number(l.stockValue);
		entry.byWarehouse[l.warehouseId] = l.quantity;
		byProduct.set(l.productId, entry);
	}
	return rows.map((p) => {
		const s = byProduct.get(p.id) ?? { total: 0, value: 0, byWarehouse: {} };
		return { ...p, stock: s.total, stockValue: s.value, byWarehouse: s.byWarehouse };
	});
}

export type ProductWithStock = Awaited<ReturnType<typeof listProductsWithStock>>[number];

export async function getProduct(id: string) {
	const [product] = await db
		.select({
			id: products.id,
			sku: products.sku,
			barcode: products.barcode,
			name: products.name,
			unit: products.unit,
			minStock: products.minStock,
			defaultCost: products.defaultCost,
			categoryId: products.categoryId,
			category: categories.name,
			archivedAt: products.archivedAt,
			createdAt: products.createdAt,
		})
		.from(products)
		.innerJoin(categories, eq(categories.id, products.categoryId))
		.where(eq(products.id, id))
		.limit(1);
	if (!product) return null;

	const levels = await db
		.select({
			warehouseId: warehouses.id,
			code: warehouses.code,
			name: warehouses.name,
			quantity: sql<number>`coalesce(${stockLevels.quantity}, 0)`,
			avgCost: sql<number>`coalesce(${stockLevels.avgCost}, 0)::float8`,
			stockValue: sql<number>`coalesce(${stockLevels.stockValue}, 0)::float8`,
		})
		.from(warehouses)
		.leftJoin(stockLevels, and(eq(stockLevels.warehouseId, warehouses.id), eq(stockLevels.productId, id)))
		.orderBy(asc(warehouses.code));

	return { product, levels };
}

/** Stock card: every movement with a running balance (per warehouse, or across all). */
export async function getStockCard(productId: string, warehouseId?: string, limit = 200) {
	const rows = await db.execute<{
		id: string;
		created_at: string;
		quantity: number;
		unit_cost: string;
		balance: number;
		transaction_id: string;
		number: string;
		type: TransactionType;
		note: string | null;
		warehouse_code: string;
	}>(sql`
		select * from (
			select m.id, m.created_at, m.quantity, m.unit_cost, m.transaction_id,
				t.number, t.type, t.note, w.code as warehouse_code,
				sum(m.quantity) over (order by m.created_at, m.id)::int as balance
			from stock_movements m
			join transactions t on t.id = m.transaction_id
			join warehouses w on w.id = m.warehouse_id
			where m.product_id = ${productId}
				${warehouseId ? sql`and m.warehouse_id = ${warehouseId}` : sql``}
		) x
		order by created_at desc, id desc
		limit ${limit}`);
	return rows.map((r) => ({ ...r, quantity: Number(r.quantity), balance: Number(r.balance), unitCost: Number(r.unit_cost) }));
}

/* ───────────── transactions ───────────── */

const toWarehouse = alias(warehouses, "to_warehouse");
const creator = alias(users, "creator");
const approver = alias(users, "approver");

export type TransactionFilters = {
	type?: TransactionType;
	status?: TransactionStatus;
	warehouseId?: string;
	q?: string;
	page?: number;
	pageSize?: number;
};

export async function listTransactions(f: TransactionFilters = {}) {
	const pageSize = f.pageSize ?? 20;
	const page = Math.max(1, f.page ?? 1);
	const where: SQL[] = [];
	if (f.type) where.push(eq(transactions.type, f.type));
	if (f.status) where.push(eq(transactions.status, f.status));
	if (f.warehouseId) where.push(or(eq(transactions.warehouseId, f.warehouseId), eq(transactions.toWarehouseId, f.warehouseId))!);
	if (f.q) where.push(or(ilike(transactions.number, `%${f.q}%`), ilike(transactions.note, `%${f.q}%`))!);
	const condition = where.length ? and(...where) : undefined;

	const itemTotals = db
		.select({
			transactionId: transactionItems.transactionId,
			lines: sql<number>`count(*)::int`.as("lines"),
			units: sql<number>`sum(${transactionItems.quantity})::int`.as("units"),
		})
		.from(transactionItems)
		.groupBy(transactionItems.transactionId)
		.as("it");

	const [rows, [total]] = await Promise.all([
		db
			.select({
				id: transactions.id,
				number: transactions.number,
				type: transactions.type,
				status: transactions.status,
				note: transactions.note,
				createdVia: transactions.createdVia,
				createdAt: transactions.createdAt,
				warehouse: warehouses.code,
				toWarehouse: toWarehouse.code,
				supplier: suppliers.name,
				createdBy: creator.name,
				lines: sql<number>`coalesce(${itemTotals.lines}, 0)`,
				units: sql<number>`coalesce(${itemTotals.units}, 0)`,
			})
			.from(transactions)
			.innerJoin(warehouses, eq(warehouses.id, transactions.warehouseId))
			.leftJoin(toWarehouse, eq(toWarehouse.id, transactions.toWarehouseId))
			.leftJoin(suppliers, eq(suppliers.id, transactions.supplierId))
			.innerJoin(creator, eq(creator.id, transactions.createdBy))
			.leftJoin(itemTotals, eq(itemTotals.transactionId, transactions.id))
			.where(condition)
			.orderBy(desc(transactions.createdAt), desc(transactions.number))
			.limit(pageSize)
			.offset((page - 1) * pageSize),
		db.select({ n: count() }).from(transactions).where(condition),
	]);
	return { rows, total: total.n, page, pageSize };
}

export type TransactionRow = Awaited<ReturnType<typeof listTransactions>>["rows"][number];

export async function getTransaction(id: string) {
	const [trx] = await db
		.select({
			id: transactions.id,
			number: transactions.number,
			type: transactions.type,
			status: transactions.status,
			note: transactions.note,
			rejectionReason: transactions.rejectionReason,
			createdVia: transactions.createdVia,
			createdAt: transactions.createdAt,
			postedAt: transactions.postedAt,
			approvedAt: transactions.approvedAt,
			warehouseId: transactions.warehouseId,
			warehouse: warehouses.name,
			warehouseCode: warehouses.code,
			toWarehouse: toWarehouse.name,
			toWarehouseCode: toWarehouse.code,
			supplier: suppliers.name,
			createdById: transactions.createdBy,
			createdBy: creator.name,
			approvedBy: approver.name,
		})
		.from(transactions)
		.innerJoin(warehouses, eq(warehouses.id, transactions.warehouseId))
		.leftJoin(toWarehouse, eq(toWarehouse.id, transactions.toWarehouseId))
		.leftJoin(suppliers, eq(suppliers.id, transactions.supplierId))
		.innerJoin(creator, eq(creator.id, transactions.createdBy))
		.leftJoin(approver, eq(approver.id, transactions.approvedBy))
		.where(eq(transactions.id, id))
		.limit(1);
	if (!trx) return null;

	const items = await db
		.select({
			id: transactionItems.id,
			productId: products.id,
			sku: products.sku,
			name: products.name,
			unit: products.unit,
			quantity: transactionItems.quantity,
			unitCost: transactionItems.unitCost,
			systemQty: transactionItems.systemQty,
			countedQty: transactionItems.countedQty,
			// live stock, used while the transaction is still pending
			available: sql<number>`coalesce((select quantity from stock_levels sl where sl.product_id = ${products.id} and sl.warehouse_id = ${trx.warehouseId}), 0)`,
		})
		.from(transactionItems)
		.innerJoin(products, eq(products.id, transactionItems.productId))
		.where(eq(transactionItems.transactionId, id))
		.orderBy(asc(products.sku));

	return { ...trx, items };
}

export async function listPending() {
	const { rows } = await listTransactions({ status: "pending", pageSize: 100 });
	return rows;
}

/** For the transaction form: products plus live stock per warehouse. */
export async function getFormData() {
	const [lookups, list] = await Promise.all([getLookups(), listProductsWithStock()]);
	return {
		...lookups,
		products: list
			.filter((p) => !p.archivedAt)
			.map((p) => ({ id: p.id, sku: p.sku, name: p.name, unit: p.unit, defaultCost: p.defaultCost, byWarehouse: p.byWarehouse })),
	};
}

export async function productNamesById(ids: string[]) {
	if (!ids.length) return new Map<string, string>();
	const rows = await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, ids));
	return new Map(rows.map((r) => [r.id, r.name]));
}
