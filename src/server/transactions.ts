import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { requiresApproval } from "@/lib/rules";
import { audit, notifyRoles, notifyUser, type Executor } from "./audit";
import { db } from "./db";
import { products, stockLevels, transactionItems, transactions, type TransactionType } from "./db/schema";
import { describeStockError, parseStockError } from "./stock-errors";

/**
 * Transaction workflow, independent of Next.js so it can be tested directly.
 * Actions in ./actions/transactions.ts wrap these with auth + revalidation.
 */

const line = z.object({
	productId: z.uuid(),
	quantity: z.number().int().min(0).max(1_000_000).optional(),
	unitCost: z.number().min(0).max(1_000_000_000).optional(),
	countedQty: z.number().int().min(0).max(1_000_000).optional(),
});

export const transactionInput = z
	.object({
		type: z.enum(["in", "out", "transfer", "opname"]),
		warehouseId: z.uuid(),
		toWarehouseId: z.uuid().optional(),
		supplierId: z.uuid().optional(),
		note: z.string().trim().max(500).optional(),
		lines: z.array(line).min(1, "Add at least one product.").max(50),
	})
	.superRefine((v, ctx) => {
		if (v.type === "transfer" && (!v.toWarehouseId || v.toWarehouseId === v.warehouseId)) {
			ctx.addIssue({ code: "custom", path: ["toWarehouseId"], message: "Choose a different destination warehouse." });
		}
		const seen = new Set<string>();
		v.lines.forEach((l, i) => {
			if (seen.has(l.productId)) ctx.addIssue({ code: "custom", path: ["lines", i], message: "Each product can only appear once." });
			seen.add(l.productId);
			if (v.type === "opname" ? l.countedQty == null : !l.quantity) {
				ctx.addIssue({
					code: "custom",
					path: ["lines", i],
					message: v.type === "opname" ? "Enter the counted quantity." : "Quantity must be at least 1.",
				});
			}
		});
	});

export type TransactionInput = z.input<typeof transactionInput>;
export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

type Actor = { id: string; name: string; role: "admin" | "manager" | "staff" };

async function productNames(ex: Executor, ids: string[]) {
	const rows = await ex.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, ids));
	const map = new Map(rows.map((r) => [r.id, r.name]));
	return (id: string) => map.get(id) ?? "a product";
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
				title: crossed.length === 1 ? `${crossed[0].name} is below minimum stock` : `${crossed.length} products dropped below minimum stock`,
				body: crossed.map((p) => `${p.name}: ${after.get(p.id) ?? 0} left (min ${p.min})`).join(" · "),
				link: crossed.length === 1 ? `/products/${crossed[0].id}` : "/products?stock=low",
			});
		}
	}
}

function failure(err: unknown, name: (id: string) => string): { ok: false; error: string } {
	const se = parseStockError(err);
	if (se) return { ok: false, error: describeStockError(se, name) };
	throw err;
}

export async function createTransaction(actor: Actor, raw: TransactionInput): Promise<Result<{ id: string; number: string; status: "posted" | "pending" }>> {
	const parsed = transactionInput.safeParse(raw);
	if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
	const input = parsed.data;
	const totalQty = input.lines.reduce((a, l) => a + (l.quantity ?? 0), 0);
	const needsApproval = requiresApproval(input.type, totalQty);
	const name = await productNames(db, input.lines.map((l) => l.productId));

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
			await audit(tx, { actorId: actor.id, action: "transaction.created", entity: "transaction", entityId: trx.id, changes: { number: trx.number, type: input.type, lines: input.lines.length, totalQty } });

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
						title: `Approval needed: ${trx.number}`,
						body: `${actor.name} submitted ${input.type === "opname" ? "a stock count" : `a stock-out of ${totalQty} units`}.`,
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
		return failure(err, name);
	}
}

export async function approveTransaction(actor: Actor, id: string): Promise<Result> {
	const [trx] = await db.select().from(transactions).where(eq(transactions.id, id)).limit(1);
	if (!trx) return { ok: false, error: "Transaction not found." };
	if (trx.status !== "pending") return { ok: false, error: "This transaction has already been processed." };
	if (trx.createdBy === actor.id) return { ok: false, error: "You can't approve your own request. Ask another manager or an admin." };

	const items = await db.select({ productId: transactionItems.productId }).from(transactionItems).where(eq(transactionItems.transactionId, id));
	const name = await productNames(db, items.map((i) => i.productId));
	try {
		await db.transaction(async (tx) => {
			await post(tx, id, actor.id, trx.type);
			await audit(tx, { actorId: actor.id, action: "transaction.approved", entity: "transaction", entityId: id, changes: { number: trx.number } });
			await notifyUser(tx, trx.createdBy, {
				type: "approved",
				title: `${trx.number} was approved`,
				body: `${actor.name} approved your ${trx.type === "opname" ? "stock count" : "request"}. Stock has been updated.`,
				link: `/transactions/${id}`,
			});
		});
		return { ok: true, data: undefined };
	} catch (err) {
		return failure(err, name);
	}
}

export async function rejectTransaction(actor: Actor, id: string, reason: string): Promise<Result> {
	const text = reason.trim();
	if (text.length < 3) return { ok: false, error: "Please give a short reason." };
	if (text.length > 500) return { ok: false, error: "Keep the reason under 500 characters." };

	return db.transaction(async (tx) => {
		const [trx] = await tx
			.update(transactions)
			.set({ status: "rejected", rejectionReason: text, approvedBy: actor.id, approvedAt: new Date() })
			.where(and(eq(transactions.id, id), eq(transactions.status, "pending")))
			.returning({ number: transactions.number, createdBy: transactions.createdBy });
		if (!trx) return { ok: false as const, error: "This transaction has already been processed." };
		await audit(tx, { actorId: actor.id, action: "transaction.rejected", entity: "transaction", entityId: id, changes: { number: trx.number, reason: text } });
		await notifyUser(tx, trx.createdBy, { type: "rejected", title: `${trx.number} was rejected`, body: text, link: `/transactions/${id}` });
		return { ok: true as const, data: undefined };
	});
}
