import { sql } from "drizzle-orm";
import {
	check,
	index,
	integer,
	jsonb,
	numeric,
	pgEnum,
	pgTable,
	pgView,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["admin", "manager", "staff"]);
export const transactionType = pgEnum("transaction_type", ["in", "out", "transfer", "opname"]);
export const transactionStatus = pgEnum("transaction_status", ["draft", "pending", "posted", "rejected"]);

export type Role = (typeof userRole.enumValues)[number];
export type TransactionType = (typeof transactionType.enumValues)[number];
export type TransactionStatus = (typeof transactionStatus.enumValues)[number];

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: "number" });
/** Ledger costs keep 6 decimals so moving-average rounding never leaves value behind on empty stock. */
const cost = (name: string) => numeric(name, { precision: 20, scale: 6, mode: "number" });

export const users = pgTable("users", {
	id: id(),
	name: text("name").notNull(),
	email: text("email").notNull().unique(),
	role: userRole("role").notNull(),
	avatarUrl: text("avatar_url"),
	createdAt: createdAt(),
});

export const categories = pgTable("categories", {
	id: id(),
	name: text("name").notNull().unique(),
	description: text("description"),
});

export const suppliers = pgTable("suppliers", {
	id: id(),
	name: text("name").notNull(),
	contactName: text("contact_name"),
	phone: text("phone"),
	email: text("email"),
	address: text("address"),
});

export const warehouses = pgTable("warehouses", {
	id: id(),
	code: text("code").notNull().unique(),
	name: text("name").notNull(),
	address: text("address"),
});

export const products = pgTable(
	"products",
	{
		id: id(),
		sku: text("sku").notNull().unique(),
		barcode: text("barcode"),
		name: text("name").notNull(),
		categoryId: uuid("category_id")
			.notNull()
			.references(() => categories.id),
		unit: text("unit").notNull().default("pcs"),
		defaultCost: money("default_cost").notNull().default(0),
		minStock: integer("min_stock").notNull().default(0),
		imageUrl: text("image_url"),
		archivedAt: timestamp("archived_at", { withTimezone: true }),
		createdAt: createdAt(),
		updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
	},
	(t) => [index("products_category_idx").on(t.categoryId), check("products_min_stock_check", sql`${t.minStock} >= 0`)],
);

export const transactions = pgTable(
	"transactions",
	{
		id: id(),
		// Filled by a trigger (IN-2026-00001, OUT-…, TRF-…, OPN-…)
		number: text("number").notNull().unique(),
		type: transactionType("type").notNull(),
		status: transactionStatus("status").notNull().default("draft"),
		warehouseId: uuid("warehouse_id")
			.notNull()
			.references(() => warehouses.id),
		toWarehouseId: uuid("to_warehouse_id").references(() => warehouses.id),
		supplierId: uuid("supplier_id").references(() => suppliers.id),
		note: text("note"),
		rejectionReason: text("rejection_reason"),
		createdBy: uuid("created_by")
			.notNull()
			.references(() => users.id),
		approvedBy: uuid("approved_by").references(() => users.id),
		approvedAt: timestamp("approved_at", { withTimezone: true }),
		postedAt: timestamp("posted_at", { withTimezone: true }),
		// Where the request came from: the app itself or Gudangku Copilot (via /api/agent).
		createdVia: text("created_via", { enum: ["app", "copilot"] }).notNull().default("app"),
		createdAt: createdAt(),
	},
	(t) => [
		index("transactions_status_idx").on(t.status),
		index("transactions_created_at_idx").on(t.createdAt),
		check(
			"transactions_transfer_check",
			sql`(${t.type} = 'transfer') = (${t.toWarehouseId} is not null) and ${t.toWarehouseId} is distinct from ${t.warehouseId}`,
		),
		check("transactions_created_via_check", sql`${t.createdVia} in ('app', 'copilot')`),
	],
);

export const transactionItems = pgTable(
	"transaction_items",
	{
		id: id(),
		transactionId: uuid("transaction_id")
			.notNull()
			.references(() => transactions.id, { onDelete: "cascade" }),
		productId: uuid("product_id")
			.notNull()
			.references(() => products.id),
		quantity: integer("quantity").notNull().default(0),
		unitCost: money("unit_cost"),
		systemQty: integer("system_qty"),
		countedQty: integer("counted_qty"),
	},
	(t) => [
		index("transaction_items_transaction_idx").on(t.transactionId),
		check("transaction_items_quantity_check", sql`${t.quantity} >= 0 and (${t.countedQty} is null or ${t.countedQty} >= 0)`),
	],
);

/** Ledger: append-only. Stock = sum(quantity). */
export const stockMovements = pgTable(
	"stock_movements",
	{
		id: id(),
		productId: uuid("product_id")
			.notNull()
			.references(() => products.id),
		warehouseId: uuid("warehouse_id")
			.notNull()
			.references(() => warehouses.id),
		quantity: integer("quantity").notNull(),
		unitCost: cost("unit_cost").notNull(),
		transactionId: uuid("transaction_id")
			.notNull()
			.references(() => transactions.id),
		transactionItemId: uuid("transaction_item_id").references(() => transactionItems.id),
		createdAt: createdAt(),
	},
	(t) => [
		index("stock_movements_product_warehouse_idx").on(t.productId, t.warehouseId),
		index("stock_movements_created_at_idx").on(t.createdAt),
	],
);

export const notifications = pgTable(
	"notifications",
	{
		id: id(),
		userId: uuid("user_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		type: text("type").notNull(),
		title: text("title").notNull(),
		body: text("body"),
		/** Structured values so the text can be rendered in the reader's language; title/body are the English fallback. */
		data: jsonb("data"),
		link: text("link"),
		readAt: timestamp("read_at", { withTimezone: true }),
		createdAt: createdAt(),
	},
	(t) => [index("notifications_user_idx").on(t.userId, t.readAt)],
);

export const auditLogs = pgTable(
	"audit_logs",
	{
		id: id(),
		actorId: uuid("actor_id").references(() => users.id),
		action: text("action").notNull(),
		entity: text("entity").notNull(),
		entityId: uuid("entity_id"),
		changes: jsonb("changes"),
		createdAt: createdAt(),
	},
	(t) => [index("audit_logs_created_at_idx").on(t.createdAt)],
);

/** Defined in SQL migration 0001 (custom). */
export const stockLevels = pgView("stock_levels", {
	productId: uuid("product_id").notNull(),
	warehouseId: uuid("warehouse_id").notNull(),
	quantity: integer("quantity").notNull(),
	avgCost: cost("avg_cost").notNull(),
	stockValue: money("stock_value").notNull(),
}).existing();
