/**
 * Wipes the database and rebuilds the demo: master data plus ~90 days of history.
 *
 * Every historical transaction is posted through the same `post_transaction`
 * database function the app uses, so the ledger is always consistent.
 * Randomness is seeded, so every reset produces the same story.
 */
import { sql } from "drizzle-orm";
import type { Db } from "../db";
import * as s from "../db/schema";
import type { TransactionType } from "../db/schema";
import { CATALOG, DEMO_USERS, SUPPLIERS, WAREHOUSES } from "./data";
import { requiresApproval } from "../../lib/rules";
import { notificationRow } from "../notification-row";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WIB = 7 * HOUR;
const HISTORY_DAYS = 90;

function mulberry32(seed: number) {
	return () => {
		seed |= 0;
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

type ProductRow = { id: string; sku: string; name: string; categoryIndex: number; cost: number; min: number };

export async function resetDemo(db: Db, now = new Date()) {
	const started = Date.now();
	const rand = mulberry32(20261217);
	const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
	const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
	const roundTo = (n: number, step: number) => Math.round(n / step) * step;

	const [admin, manager, staff] = DEMO_USERS;
	const stats = { transactions: 0, pending: 0 };

	await db.transaction(async (tx) => {
		await tx.execute(
			sql`TRUNCATE audit_logs, notifications, stock_movements, transaction_items, transactions, products, categories, suppliers, warehouses, users RESTART IDENTITY CASCADE`,
		);
		for (const t of ["in", "out", "transfer", "opname"]) {
			await tx.execute(sql.raw(`ALTER SEQUENCE transaction_number_${t}_seq RESTART`));
		}

		/* ── master data ── */
		await tx.insert(s.users).values(DEMO_USERS);
		const wh = await tx.insert(s.warehouses).values(WAREHOUSES).returning({ id: s.warehouses.id, code: s.warehouses.code });
		const sup = await tx.insert(s.suppliers).values(SUPPLIERS).returning({ id: s.suppliers.id });
		const cat = await tx
			.insert(s.categories)
			.values(CATALOG.map((c) => ({ name: c.name, description: c.description })))
			.returning({ id: s.categories.id });

		const productValues = CATALOG.flatMap((c, ci) =>
			c.products.map((p, pi) => ({
				sku: `${c.prefix}-${String(pi + 1).padStart(3, "0")}`,
				barcode: `899${String(ci + 1).padStart(2, "0")}${String(pi + 1).padStart(4, "0")}${int(1000, 9999)}`,
				name: p.name,
				categoryId: cat[ci].id,
				unit: p.unit,
				defaultCost: p.cost,
				minStock: p.min,
				createdAt: new Date(now.getTime() - (HISTORY_DAYS + 5) * DAY),
			})),
		);
		const inserted = await tx.insert(s.products).values(productValues).returning({ id: s.products.id, sku: s.products.sku });
		const products: ProductRow[] = inserted.map((row, i) => {
			const ci = CATALOG.findIndex((c) => row.sku.startsWith(c.prefix));
			const p = CATALOG[ci].products[Number(row.sku.slice(-3)) - 1];
			return { id: row.id, sku: row.sku, name: p.name, categoryIndex: ci, cost: productValues[i].defaultCost, min: p.min };
		});

		/* ── history simulation ── */
		const stock = new Map<string, number>();
		const key = (p: string, w: string) => `${p}:${w}`;
		const qtyOf = (p: string, w: string) => stock.get(key(p, w)) ?? 0;
		const add = (p: string, w: string, q: number) => stock.set(key(p, w), qtyOf(p, w) + q);

		const audit: (typeof s.auditLogs.$inferInsert)[] = [];
		const notes: (typeof s.notifications.$inferInsert)[] = [];

		type Line = { productId: string; quantity?: number; unitCost?: number; countedQty?: number };
		async function record(opts: {
			type: TransactionType;
			warehouseId: string;
			toWarehouseId?: string;
			supplierId?: string;
			at: Date;
			lines: Line[];
			outcome: "posted" | "approved" | "pending" | "rejected";
			note?: string;
			rejectionReason?: string;
		}) {
			const creator = opts.type === "in" && rand() < 0.3 ? admin.id : staff.id;
			const [trx] = await tx
				.insert(s.transactions)
				.values({
					number: sql`next_transaction_number(${opts.type}::transaction_type)`,
					type: opts.type,
					status: opts.outcome === "posted" ? "draft" : "pending",
					warehouseId: opts.warehouseId,
					toWarehouseId: opts.toWarehouseId,
					supplierId: opts.supplierId,
					note: opts.note,
					createdBy: creator,
					createdAt: opts.at,
				})
				.returning({ id: s.transactions.id, number: s.transactions.number });
			await tx.insert(s.transactionItems).values(
				opts.lines.map((l) => ({
					transactionId: trx.id,
					productId: l.productId,
					quantity: l.quantity ?? 0,
					unitCost: l.unitCost,
					countedQty: l.countedQty,
				})),
			);
			stats.transactions++;
			audit.push({ actorId: creator, action: "transaction.created", entity: "transaction", entityId: trx.id, changes: { number: trx.number, type: opts.type }, createdAt: opts.at });

			if (opts.outcome === "pending") {
				stats.pending++;
				for (const u of [manager, admin]) {
					notes.push({
						userId: u.id,
						...notificationRow({
							type: "approval_request",
							data: { number: trx.number, actor: staff.name, what: opts.type === "opname" ? "count" : "out", qty: opts.lines.reduce((a, l) => a + (l.quantity ?? 0), 0) },
							link: `/transactions/${trx.id}`,
						}),
						createdAt: opts.at,
					});
				}
				return trx;
			}

			const decidedAt = opts.outcome === "posted" ? opts.at : new Date(Math.min(opts.at.getTime() + int(1, 4) * HOUR, now.getTime() - 60_000));
			if (opts.outcome === "rejected") {
				await tx.execute(
					sql`UPDATE transactions SET status = 'rejected', rejection_reason = ${opts.rejectionReason ?? null}, approved_by = ${manager.id}, approved_at = ${decidedAt.toISOString()}::timestamptz WHERE id = ${trx.id}`,
				);
				audit.push({ actorId: manager.id, action: "transaction.rejected", entity: "transaction", entityId: trx.id, changes: { number: trx.number, reason: opts.rejectionReason }, createdAt: decidedAt });
				notes.push({
					userId: creator,
					...notificationRow({ type: "rejected", data: { number: trx.number, actor: manager.name, reason: opts.rejectionReason }, link: `/transactions/${trx.id}` }),
					readAt: decidedAt,
					createdAt: decidedAt,
				});
				return trx;
			}

			const actor = opts.outcome === "approved" ? manager.id : creator;
			await tx.execute(sql`SELECT post_transaction(${trx.id}, ${actor})`);
			await tx.execute(sql`UPDATE transactions SET posted_at = ${decidedAt.toISOString()}::timestamptz, approved_at = CASE WHEN approved_by IS NULL THEN NULL ELSE ${decidedAt.toISOString()}::timestamptz END WHERE id = ${trx.id}`);
			await tx.execute(sql`UPDATE stock_movements SET created_at = ${decidedAt.toISOString()}::timestamptz WHERE transaction_id = ${trx.id}`);

			// Mirror the database rules in memory so the simulation knows what is in stock.
			for (const l of opts.lines) {
				if (opts.type === "in") add(l.productId, opts.warehouseId, l.quantity!);
				else if (opts.type === "out") add(l.productId, opts.warehouseId, -l.quantity!);
				else if (opts.type === "transfer") {
					add(l.productId, opts.warehouseId, -l.quantity!);
					add(l.productId, opts.toWarehouseId!, l.quantity!);
				} else stock.set(key(l.productId, opts.warehouseId), l.countedQty!);
			}
			if (opts.outcome === "approved") {
				audit.push({ actorId: manager.id, action: "transaction.approved", entity: "transaction", entityId: trx.id, changes: { number: trx.number }, createdAt: decidedAt });
				notes.push({
					userId: creator,
					...notificationRow({
						type: "approved",
						data: { number: trx.number, actor: manager.name, what: opts.type === "opname" ? "count" : "request" },
						link: `/transactions/${trx.id}`,
					}),
					readAt: now.getTime() - decidedAt.getTime() > 2 * DAY ? decidedAt : null,
					createdAt: decidedAt,
				});
			}
			return trx;
		}

		const [SBY, KDR, MLG] = wh;
		const dayStart = (daysAgo: number) => {
			// midnight in Jakarta time, expressed as a UTC instant
			const wibNow = now.getTime() + WIB;
			return new Date(Math.floor(wibNow / DAY) * DAY - daysAgo * DAY - WIB);
		};
		const atHour = (daysAgo: number, hour: number) => {
			const t = new Date(dayStart(daysAgo).getTime() + hour * HOUR + int(0, 59) * 60_000);
			return t.getTime() < now.getTime() ? t : null;
		};
		const supplierFor = (p: ProductRow) => sup[CATALOG[p.categoryIndex].supplier].id;
		const priceOf = (p: ProductRow) => roundTo(p.cost * (0.95 + rand() * 0.13), 100);

		// Products left without restock near the end, so the demo has low-stock alerts.
		const neglected = new Set([3, 11, 19, 27, 38, 47, 55].map((i) => products[i].id));
		const neglectedList = products.filter((p) => neglected.has(p.id));
		const LAST_STRETCH = 35;

		// Opening stock: one goods receipt per supplier per warehouse, 15 minutes apart.
		let slot = 0;
		for (const w of wh) {
			const factor = w.code === "SBY" ? [2, 3] : [1, 2];
			const bySupplier = new Map<string, Line[]>();
			for (const p of products) {
				const sid = supplierFor(p);
				const list = bySupplier.get(sid) ?? [];
				list.push({ productId: p.id, quantity: p.min * int(factor[0], factor[1]) + int(0, 9), unitCost: priceOf(p) });
				bySupplier.set(sid, list);
			}
			for (const [supplierId, lines] of bySupplier) {
				const at = new Date(dayStart(HISTORY_DAYS).getTime() + 8 * HOUR + slot++ * 15 * 60_000);
				await record({ type: "in", warehouseId: w.id, supplierId, at, lines, outcome: "posted", note: "Opening stock" });
			}
		}

		// Each day: plan events with a time, then run them in time order,
		// so transaction numbers follow the clock and stock checks see the right state.
		type Event = { at: Date; run: (at: Date) => Promise<unknown> };
		const byId = new Map(products.map((p) => [p.id, p]));
		const minutes = (at: Date, m: number) => new Date(at.getTime() + m * 60_000);

		for (let d = HISTORY_DAYS - 1; d >= 0; d--) {
			const weekday = new Date(dayStart(d).getTime() + WIB).getUTCDay();
			const weekend = weekday === 0 || weekday === 6;
			const events: Event[] = [];
			const plan = (at: Date | null, run: Event["run"]) => {
				if (at) events.push({ at, run });
			};

			// Stock-outs
			const outs = weekend ? int(0, 1) : int(3, 6);
			for (let i = 0; i < outs; i++) {
				const w = rand() < 0.5 ? SBY : rand() < 0.5 ? KDR : MLG;
				const rejectThis = d === 20 && i === 0;
				plan(atHour(d, int(8, 16)), async (at) => {
					const bulk = rand() < 0.12;
					const lines: Line[] = [];
					for (let n = int(1, 4); n > 0; n--) {
						const drain = d < LAST_STRETCH && rand() < 0.5;
						const p = drain ? pick(neglectedList) : pick(products);
						const available = qtyOf(p.id, w.id);
						if (available <= 0 || lines.some((l) => l.productId === p.id)) continue;
						const want = Math.max(1, Math.ceil(rand() * p.min * (bulk ? 1.2 : drain ? 1 : 0.45)));
						lines.push({ productId: p.id, quantity: Math.min(available, want) });
					}
					if (!lines.length) return;
					if (rejectThis) {
						return record({ type: "out", warehouseId: w.id, at, lines, outcome: "rejected", note: "Request for event booth", rejectionReason: "Not budgeted this month. Please resubmit in January." });
					}
					const total = lines.reduce((a, l) => a + l.quantity!, 0);
					return record({
						type: "out",
						warehouseId: w.id,
						at,
						lines,
						outcome: requiresApproval("out", total) ? "approved" : "posted",
						note: pick(["Office use", "Branch request", "Customer order", "Maintenance", "Project site", undefined]),
					});
				});
			}

			// Restock what runs low, one goods receipt per supplier
			if (!weekend) {
				for (const w of wh) {
					plan(atHour(d, int(9, 15)), async (at) => {
						const bySupplier = new Map<string, Line[]>();
						for (const p of products) {
							if (d < LAST_STRETCH && neglected.has(p.id)) continue;
							const q = qtyOf(p.id, w.id);
							const reorderPoint = p.min * (w.code === "SBY" ? 1 : 0.6);
							if (q >= reorderPoint || rand() < 0.4) continue;
							const target = p.min * (w.code === "SBY" ? 3 : 1.5);
							const list = bySupplier.get(supplierFor(p)) ?? [];
							list.push({ productId: p.id, quantity: Math.max(Math.ceil(p.min / 2), Math.ceil(target - q)), unitCost: priceOf(p) });
							bySupplier.set(supplierFor(p), list);
						}
						let m = 0;
						for (const [supplierId, lines] of bySupplier) {
							await record({ type: "in", warehouseId: w.id, supplierId, at: minutes(at, m), lines, outcome: "posted", note: `PO-${int(1000, 9999)}` });
							m += 3;
						}
					});
				}
			}

			// Transfers from the main warehouse to a branch
			if (!weekend && d % 4 === 1) {
				const to = rand() < 0.5 ? KDR : MLG;
				plan(atHour(d, int(10, 14)), async (at) => {
					const lines = products
						.filter((p) => !(d < LAST_STRETCH && neglected.has(p.id)))
						.filter((p) => qtyOf(p.id, to.id) < p.min && qtyOf(p.id, SBY.id) > p.min * 1.5)
						.slice(0, int(2, 4))
						.map((p) => ({ productId: p.id, quantity: Math.ceil(p.min * 0.6) }));
					if (lines.length) {
						await record({ type: "transfer", warehouseId: SBY.id, toWarehouseId: to.id, at, lines, outcome: "posted", note: `Replenish ${to.code}` });
					}
				});
			}

			// Monthly stock counts, one category per warehouse
			if ([75, 45, 15].includes(d)) {
				wh.forEach((w, wi) => {
					const ci = (d / 15 + wi) % CATALOG.length;
					const base = atHour(d, 16);
					plan(base && minutes(base, wi * 5), (at) =>
						record({
							type: "opname",
							warehouseId: w.id,
							at,
							lines: products
								.filter((p) => p.categoryIndex === ci)
								.map((p) => ({ productId: p.id, countedQty: Math.max(0, qtyOf(p.id, w.id) + (rand() < 0.6 ? 0 : int(-3, 1))) })),
							outcome: "approved",
							note: `Monthly count — ${CATALOG[ci].name}`,
						}),
					);
				});
			}

			// Open items waiting for approval, so the flow can be tried right away.
			if (d === 0) {
				plan(new Date(now.getTime() - 55 * 60_000), async (at) => {
					const lines = products
						.filter((p) => qtyOf(p.id, SBY.id) >= 40)
						.slice(0, 2)
						.map((p) => ({ productId: p.id, quantity: 35 }));
					if (lines.length) {
						await record({ type: "out", warehouseId: SBY.id, at, lines, outcome: "pending", note: "Bulk request from Kediri branch office" });
					}
				});
				plan(new Date(now.getTime() - 25 * 60_000), (at) =>
					record({
						type: "opname",
						warehouseId: KDR.id,
						at,
						lines: products
							.filter((p) => p.categoryIndex === 1)
							.slice(0, 4)
							.map((p, i) => ({ productId: p.id, countedQty: Math.max(0, qtyOf(p.id, KDR.id) - (i === 1 ? 2 : 0)) })),
						outcome: "pending",
						note: "Spot check — office supplies shelf",
					}),
				);
			}

			events.sort((a, b) => a.at.getTime() - b.at.getTime());
			for (const e of events) await e.run(e.at);
		}

		// Low-stock summary for managers.
		const totals = new Map<string, number>();
		for (const [k, q] of stock) {
			const pid = k.split(":")[0];
			totals.set(pid, (totals.get(pid) ?? 0) + q);
		}
		const low = [...totals].filter(([pid, q]) => q < byId.get(pid)!.min).length;
		if (low) {
			for (const u of [manager, admin]) {
				notes.push({ userId: u.id, ...notificationRow({ type: "low_stock", data: { count: low }, link: "/products?stock=low" }), createdAt: new Date(now.getTime() - 3 * HOUR) });
			}
		}

		for (let i = 0; i < audit.length; i += 500) await tx.insert(s.auditLogs).values(audit.slice(i, i + 500));
		for (let i = 0; i < notes.length; i += 500) await tx.insert(s.notifications).values(notes.slice(i, i + 500));
	});

	return { ...stats, ms: Date.now() - started };
}
