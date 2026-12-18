import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { en, type Dictionary } from "@/i18n/dictionaries/en";
import { requiresApproval } from "@/lib/rules";
import { audit, notifyRoles, notifyUser, type Executor } from "./audit";
import { db } from "./db";
import { products, stockLevels, transactionItems, transactions, type TransactionType } from "./db/schema";
import { describeStockError, parseStockError } from "./stock-errors";

/**
 * Transaction workflow, independent of Next.js so it can be tested directly.
 * Actions in ./actions/transactions.ts wrap these with auth + revalidation.
 * `t` only affects the language of returned error messages.
 */

const line = z.object({
	productId: z.uuid(),
	quantity: z.number().int().min(0).max(1_000_000).optional(),
	unitCost: z.number().min(0).max(1_000_000_000).optional(),
	countedQty: z.number().int().min(0).max(1_000_000).optional(),
});

export const transactionSchema = (t: Dictionary = en) =>
	z
	.object({
		type: z.enum(["in", "out", "transfer", "opname"]),
		warehouseId: z.uuid(),
		toWarehouseId: z.uuid().optional(),
		supplierId: z.uuid().optional(),
		note: z.string().trim().max(500).optional(),
		lines: z.array(line).min(1, t.errors.addOneProduct).max(50),
	})
	.superRefine((v, ctx) => {
		if (v.type === "transfer" && (!v.toWarehouseId || v.toWarehouseId === v.warehouseId)) {
			ctx.addIssue({ code: "custom", path: ["toWarehouseId"], message: t.errors.differentDestination });
		}
		const seen = new Set<string>();
		v.lines.forEach((l, i) => {
			if (seen.has(l.productId)) ctx.addIssue({ code: "custom", path: ["lines", i], message: t.errors.productOnce });
			seen.add(l.productId);
			if (v.type === "opname" ? l.countedQty == null : !l.quantity) {
				ctx.addIssue({
					code: "custom",
					path: ["lines", i],
					message: v.type === "opname" ? t.errors.enterCounted : t.errors.qtyAtLeastOne,
				});
			}
		});
	});

export type TransactionInput = z.input<ReturnType<typeof transactionSchema>>;
export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

type Actor = { id: string; name: string; role: "admin" | "manager" | "staff" };

async function productNames(ex: Executor, ids: string[], t: Dictionary) {
	const rows = await ex.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, ids));
	const map = new Map(rows.map((r) => [r.id, r.name]));
	return (id: string) => map.get(id) ?? t.errors.aProduct;
}

async function totalsFor(ex: Executor, productIds: string[]) {
	if (!productIds.length) return new Map<string, number>();
	const rows = await ex
		.select({ productId: stockLevels.productId, qty: sql<number>`sum(${stockLevels.quantity})::int` })
		.from(stockLevels)
		.where(inArray(stockLevels.productId, productIds))
		.groupBy(stockLevels.productId);
	return new Map(rows.map((r) => [r.productId, Number(r.qty)]));
}

/** Calls post_transaction() and raises a low-stock alert for products that just dropped below their minimum. */
async function post(ex: Executor, trxId: string, actorId: string, type: TransactionType) {
	const items = await ex.select({ productId: transactionItems.productId }).from(transactionItems).where(eq(transactionItems.transactionId, trxId));
	const ids = items.map((i) => i.productId);
	const before = type === "out" || type === "opname" ? await totalsFor(ex, ids) : null;

	await ex.execute(sql`SELECT post_transaction(${trxId}, ${actorId})`);

	if (before) {
		const after = await totalsFor(ex, ids);
		const mins = await ex.select({ id: products.id, name: products.name, min: products.minStock }).from(products).where(inArray(products.id, ids));
		const crossed = mins.filter((p) => (before.get(p.id) ?? 0) >= p.min && (after.get(p.id) ?? 0) < p.min);
		if (crossed.length) {
			await notifyRoles(ex, ["manager", "admin"], {
				type: "low_stock",
				data: { items: crossed.map((p) => ({ name: p.name, qty: after.get(p.id) ?? 0, min: p.min })) },
				link: crossed.length === 1 ? `/products/${crossed[0].id}` : "/products?stock=low",
			});
		}
	}
}

function failure(err: unknown, name: (id: string) => string, t: Dictionary): { ok: false; error: string } {
	const se = parseStockError(err);
	if (se) return { ok: false, error: describeStockError(se, name, t) };
	throw err;
}

export async function createTransaction(
	actor: Actor,
	raw: TransactionInput,
	t: Dictionary = en,
	opts: { via?: "app" | "copilot" } = {},
): Promise<Result<{ id: string; number: string; status: "posted" | "pending" }>> {
	const via = opts.via ?? "app";
	const parsed = transactionSchema(t).safeParse(raw);
	if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? t.errors.invalidInput };
	const input = parsed.data;
	const totalQty = input.lines.reduce((a, l) => a + (l.quantity ?? 0), 0);
	const needsApproval = requiresApproval(input.type, totalQty);
	const name = await productNames(db, input.lines.map((l) => l.productId), t);

	try {
		const trx = await db.transaction(async (tx) => {
			const [trx] = await tx
				.insert(transactions)
				.values({
					number: sql`next_transaction_number(${input.type}::transaction_type)`,
					type: input.type,
					status: needsApproval ? "pending" : "draft",
					warehouseId: input.warehouseId,
					toWarehouseId: input.type === "transfer" ? input.toWarehouseId : null,
					supplierId: input.type === "in" ? input.supplierId : null,
					note: input.note || null,
					createdBy: actor.id,
					createdVia: via,
				})
				.returning({ id: transactions.id, number: transactions.number });

			await tx.insert(transactionItems).values(
				input.lines.map((l) => ({
					transactionId: trx.id,
					productId: l.productId,
					quantity: input.type === "opname" ? 0 : l.quantity!,
					unitCost: input.type === "in" ? l.unitCost : undefined,
					countedQty: input.type === "opname" ? l.countedQty : undefined,
				})),
			);
			await audit(tx, { actorId: actor.id, action: "transaction.created", entity: "transaction", entityId: trx.id, changes: { number: trx.number, type: input.type, lines: input.lines.length, totalQty, ...(via === "copilot" && { via }) } });

			if (needsApproval) {
				// Validate stock now as well, so the requester hears about a shortage straight away.
				if (input.type === "out") {
					const totals = await tx
						.select({ productId: stockLevels.productId, qty: stockLevels.quantity })
						.from(stockLevels)
						.where(and(eq(stockLevels.warehouseId, input.warehouseId), inArray(stockLevels.productId, input.lines.map((l) => l.productId))));
					const have = new Map(totals.map((t) => [t.productId, t.qty]));
					const short = input.lines.find((l) => (have.get(l.productId) ?? 0) < l.quantity!);
					if (short) {
						throw Object.assign(new Error("INSUFFICIENT_STOCK"), {
							code: "P0001",
							detail: `product=${short.productId} available=${have.get(short.productId) ?? 0} requested=${short.quantity}`,
						});
					}
				}
				await notifyRoles(
					tx,
					["manager", "admin"],
					{
						type: "approval_request",
						data: { number: trx.number, actor: actor.name, what: input.type === "opname" ? "count" : "out", qty: totalQty },
						link: `/transactions/${trx.id}`,
					},
					actor.id,
				);
				return { ...trx, status: "pending" as const };
			}

			await post(tx, trx.id, actor.id, input.type);
			return { ...trx, status: "posted" as const };
		});
		return { ok: true, data: trx };
	} catch (err) {
		return failure(err, name, t);
	}
}

export async function approveTransaction(actor: Actor, id: string, t: Dictionary = en): Promise<Result> {
	const [trx] = await db.select().from(transactions).where(eq(transactions.id, id)).limit(1);
	if (!trx) return { ok: false, error: t.errors.notFound };
	if (trx.status !== "pending") return { ok: false, error: t.errors.alreadyProcessed };
	if (trx.createdBy === actor.id) return { ok: false, error: t.errors.ownRequest };

	const items = await db.select({ productId: transactionItems.productId }).from(transactionItems).where(eq(transactionItems.transactionId, id));
	const name = await productNames(db, items.map((i) => i.productId), t);
	try {
		await db.transaction(async (tx) => {
			await post(tx, id, actor.id, trx.type);
			await audit(tx, { actorId: actor.id, action: "transaction.approved", entity: "transaction", entityId: id, changes: { number: trx.number } });
			await notifyUser(tx, trx.createdBy, {
				type: "approved",
				data: { number: trx.number, actor: actor.name, what: trx.type === "opname" ? "count" : "request" },
				link: `/transactions/${id}`,
			});
		});
		return { ok: true, data: undefined };
	} catch (err) {
		return failure(err, name, t);
	}
}

export async function rejectTransaction(actor: Actor, id: string, reason: string, t: Dictionary = en): Promise<Result> {
	const text = reason.trim();
	if (text.length < 3) return { ok: false, error: t.errors.giveReason };
	if (text.length > 500) return { ok: false, error: t.errors.reasonTooLong };

	return db.transaction(async (tx) => {
		const [trx] = await tx
			.update(transactions)
			.set({ status: "rejected", rejectionReason: text, approvedBy: actor.id, approvedAt: new Date() })
			.where(and(eq(transactions.id, id), eq(transactions.status, "pending")))
			.returning({ number: transactions.number, createdBy: transactions.createdBy });
		if (!trx) return { ok: false as const, error: t.errors.alreadyProcessed };
		await audit(tx, { actorId: actor.id, action: "transaction.rejected", entity: "transaction", entityId: id, changes: { number: trx.number, reason: text } });
		await notifyUser(tx, trx.createdBy, { type: "rejected", data: { number: trx.number, actor: actor.name, reason: text }, link: `/transactions/${id}` });
		return { ok: true as const, data: undefined };
	});
}
