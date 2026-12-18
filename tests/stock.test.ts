/**
 * Integration tests against a real Postgres (the docker-compose database),
 * because the stock rules live in the database: post_transaction() and its locks.
 */
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { client, db } from "@/server/db";
import { notifications, products, stockLevels, transactions, warehouses } from "@/server/db/schema";
import { DEMO_USERS } from "@/server/seed/data";
import { resetDemo } from "@/server/seed/reset";
import { approveTransaction, createTransaction, rejectTransaction } from "@/server/transactions";

const user = (role: "admin" | "manager" | "staff") => DEMO_USERS.find((u) => u.role === role)! as { id: string; name: string; role: typeof role };
const staff = user("staff");
const manager = user("manager");
const admin = user("admin");

let SBY: string;
let KDR: string;
let productId: string;

async function stockOf(pid: string, wid: string) {
	const [row] = await db
		.select({ q: stockLevels.quantity })
		.from(stockLevels)
		.where(and(eq(stockLevels.productId, pid), eq(stockLevels.warehouseId, wid)));
	return row?.q ?? 0;
}

/** Gives the test product an exact quantity in a warehouse via a stock count. */
async function setStock(pid: string, wid: string, qty: number) {
	const res = await createTransaction(staff, { type: "opname", warehouseId: wid, lines: [{ productId: pid, countedQty: qty }] });
	if (!res.ok) throw new Error(res.error);
	const ok = await approveTransaction(manager, res.data.id);
	if (!ok.ok) throw new Error(ok.error);
}

beforeAll(async () => {
	await resetDemo(db, new Date());
	const whs = await db.select().from(warehouses);
	SBY = whs.find((w) => w.code === "SBY")!.id;
	KDR = whs.find((w) => w.code === "KDR")!.id;
	[{ id: productId }] = await db.select({ id: products.id }).from(products).where(eq(products.sku, "ATK-001"));
});

afterAll(async () => {
	await client.end();
});

describe("seeded demo data", () => {
	it("never has negative stock", async () => {
		const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(stockLevels).where(sql`${stockLevels.quantity} < 0`);
		expect(n).toBe(0);
	});

	it("has requests waiting for approval and some low-stock products", async () => {
		const [{ pending }] = await db.select({ pending: sql<number>`count(*)::int` }).from(transactions).where(eq(transactions.status, "pending"));
		expect(pending).toBe(2);
		const low = await db.execute<{ n: number }>(sql`
			select count(*)::int as n from products p
			where coalesce((select sum(quantity) from stock_levels s where s.product_id = p.id), 0) < p.min_stock`);
		expect(Number(low[0].n)).toBeGreaterThan(0);
	});
});

describe("posting rules", () => {
	it("posts a small stock-out immediately", async () => {
		await setStock(productId, SBY, 20);
		const res = await createTransaction(staff, { type: "out", warehouseId: SBY, lines: [{ productId, quantity: 5 }] });
		expect(res).toMatchObject({ ok: true, data: { status: "posted" } });
		expect(await stockOf(productId, SBY)).toBe(15);
	});

	it("refuses to take more than is in stock and leaves nothing behind", async () => {
		await setStock(productId, SBY, 10);
		const before = await db.select({ n: sql<number>`count(*)::int` }).from(transactions);
		const res = await createTransaction(staff, { type: "out", warehouseId: SBY, lines: [{ productId, quantity: 11 }] });
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.error).toMatch(/Not enough stock .*10 available, 11 requested/);
		expect(await stockOf(productId, SBY)).toBe(10);
		const after = await db.select({ n: sql<number>`count(*)::int` }).from(transactions);
		expect(after[0].n).toBe(before[0].n);
	});

	it("moves stock between warehouses in one transfer", async () => {
		await setStock(productId, SBY, 30);
		await setStock(productId, KDR, 0);
		const res = await createTransaction(staff, { type: "transfer", warehouseId: SBY, toWarehouseId: KDR, lines: [{ productId, quantity: 12 }] });
		expect(res.ok).toBe(true);
		expect(await stockOf(productId, SBY)).toBe(18);
		expect(await stockOf(productId, KDR)).toBe(12);
	});

	it("rejects a transfer to the same warehouse", async () => {
		const res = await createTransaction(staff, { type: "transfer", warehouseId: SBY, toWarehouseId: SBY, lines: [{ productId, quantity: 1 }] });
		expect(res).toMatchObject({ ok: false });
	});

	it("values stock-outs at the moving-average cost", async () => {
		await setStock(productId, KDR, 0);
		await createTransaction(staff, { type: "in", warehouseId: KDR, lines: [{ productId, quantity: 10, unitCost: 1000 }] });
		await createTransaction(staff, { type: "in", warehouseId: KDR, lines: [{ productId, quantity: 10, unitCost: 2000 }] });
		const [level] = await db.select().from(stockLevels).where(and(eq(stockLevels.productId, productId), eq(stockLevels.warehouseId, KDR)));
		expect(Number(level.avgCost)).toBe(1500);
		await createTransaction(staff, { type: "out", warehouseId: KDR, lines: [{ productId, quantity: 4 }] });
		const [after] = await db.select().from(stockLevels).where(and(eq(stockLevels.productId, productId), eq(stockLevels.warehouseId, KDR)));
		expect(after.quantity).toBe(16);
		expect(Number(after.stockValue)).toBe(16 * 1500);
	});
});

describe("approvals", () => {
	it("sends large stock-outs for approval and notifies managers", async () => {
		await setStock(productId, SBY, 100);
		const res = await createTransaction(staff, { type: "out", warehouseId: SBY, lines: [{ productId, quantity: 60 }] });
		expect(res).toMatchObject({ ok: true, data: { status: "pending" } });
		if (!res.ok) return;
		expect(await stockOf(productId, SBY)).toBe(100); // nothing moves until approved

		const notes = await db.select().from(notifications).where(eq(notifications.link, `/transactions/${res.data.id}`));
		expect(notes.map((n) => n.userId).sort()).toEqual([admin.id, manager.id].sort());

		expect(await approveTransaction(manager, res.data.id)).toEqual({ ok: true, data: undefined });
		expect(await stockOf(productId, SBY)).toBe(40);
		expect(await approveTransaction(admin, res.data.id)).toMatchObject({ ok: false }); // not twice
	});

	it("does not let someone approve their own request", async () => {
		await setStock(productId, SBY, 100);
		const res = await createTransaction(manager, { type: "out", warehouseId: SBY, lines: [{ productId, quantity: 70 }] });
		if (!res.ok) throw new Error(res.error);
		expect(await approveTransaction(manager, res.data.id)).toMatchObject({ ok: false, error: expect.stringMatching(/own request/) });
		expect(await approveTransaction(admin, res.data.id)).toMatchObject({ ok: true });
	});

	it("fails approval cleanly if stock ran out while the request was waiting", async () => {
		await setStock(productId, SBY, 60);
		const big = await createTransaction(staff, { type: "out", warehouseId: SBY, lines: [{ productId, quantity: 55 }] });
		if (!big.ok) throw new Error(big.error);
		await createTransaction(staff, { type: "out", warehouseId: SBY, lines: [{ productId, quantity: 10 }] }); // posts now
		const res = await approveTransaction(manager, big.data.id);
		expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/Not enough stock/) });
		const [t] = await db.select().from(transactions).where(eq(transactions.id, big.data.id));
		expect(t.status).toBe("pending");
		expect(await stockOf(productId, SBY)).toBe(50);
	});

	it("rejection keeps stock unchanged and records the reason", async () => {
		await setStock(productId, SBY, 80);
		const res = await createTransaction(staff, { type: "out", warehouseId: SBY, lines: [{ productId, quantity: 51 }] });
		if (!res.ok) throw new Error(res.error);
		expect(await rejectTransaction(manager, res.data.id, "Not budgeted")).toMatchObject({ ok: true });
		const [t] = await db.select().from(transactions).where(eq(transactions.id, res.data.id));
		expect(t).toMatchObject({ status: "rejected", rejectionReason: "Not budgeted" });
		expect(await stockOf(productId, SBY)).toBe(80);
	});

	it("stock counts book the difference against the system quantity", async () => {
		await setStock(productId, SBY, 25);
		const res = await createTransaction(staff, { type: "opname", warehouseId: SBY, lines: [{ productId, countedQty: 22 }] });
		if (!res.ok) throw new Error(res.error);
		expect(await stockOf(productId, SBY)).toBe(25);
		await approveTransaction(manager, res.data.id);
		expect(await stockOf(productId, SBY)).toBe(22);
	});
});

describe("concurrency", () => {
	it("never oversells when many stock-outs race for the same stock", async () => {
		await setStock(productId, SBY, 10);
		// 8 requests of 3 units each race for 10 units: at most 3 can succeed.
		const results = await Promise.all(
			Array.from({ length: 8 }, () => createTransaction(staff, { type: "out", warehouseId: SBY, lines: [{ productId, quantity: 3 }] })),
		);
		const succeeded = results.filter((r) => r.ok).length;
		expect(succeeded).toBe(3);
		expect(await stockOf(productId, SBY)).toBe(1);
	});
});

describe("copilot receipts", () => {
	it("marks transactions created through the agent API and keeps the usual rules", async () => {
		const res = await createTransaction(
			staff,
			{ type: "in", warehouseId: KDR, note: "Copilot · PO-TEST", lines: [{ productId, quantity: 7, unitCost: 1000 }] },
			undefined,
			{ via: "copilot" },
		);
		if (!res.ok) throw new Error(res.error);
		expect(res.data.status).toBe("posted");
		const [row] = await db.select({ via: transactions.createdVia }).from(transactions).where(eq(transactions.id, res.data.id));
		expect(row.via).toBe("copilot");

		const app = await createTransaction(staff, { type: "in", warehouseId: KDR, lines: [{ productId, quantity: 1, unitCost: 1000 }] });
		if (!app.ok) throw new Error(app.error);
		const [appRow] = await db.select({ via: transactions.createdVia }).from(transactions).where(eq(transactions.id, app.data.id));
		expect(appRow.via).toBe("app");
	});
});
