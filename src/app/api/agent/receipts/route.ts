import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { actingUser, agentAuthorized, badRequest, unauthorized } from "@/server/agent/auth";
import { resolveReceipt } from "@/server/agent/queries";
import { db } from "@/server/db";
import { transactions } from "@/server/db/schema";
import { createTransaction } from "@/server/transactions";

export const dynamic = "force-dynamic";

const body = z.object({
	// PO / invoice reference; also the idempotency key, so a retried request never books goods twice.
	reference: z.string().trim().min(3).max(120),
	warehouse: z.string().trim().toUpperCase(),
	supplier: z.string().trim().min(1),
	note: z.string().trim().max(300).optional(),
	lines: z
		.array(z.object({ sku: z.string().trim().toUpperCase(), quantity: z.number().int().min(1).max(100_000), unitCost: z.number().min(0).max(1_000_000_000) }))
		.min(1)
		.max(50),
});

/**
 * Books a goods receipt (stock in) for an invoice the user approved in Gudangku Copilot.
 * Runs through the normal workflow, so ledger rules, audit log and notifications all apply.
 */
export async function POST(req: Request) {
	if (!agentAuthorized(req)) return unauthorized();
	const actor = await actingUser(req);
	if (!actor) return badRequest("x-acting-user must be a demo user id");

	const parsed = body.safeParse(await req.json().catch(() => null));
	if (!parsed.success) return badRequest(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
	const input = parsed.data;
	const note = `Copilot · ${input.reference}${input.note ? ` · ${input.note}` : ""}`;

	const [existing] = await db
		.select({ id: transactions.id, number: transactions.number, status: transactions.status })
		.from(transactions)
		.where(and(eq(transactions.createdVia, "copilot"), eq(transactions.note, note)))
		.limit(1);
	if (existing) return Response.json({ ...existing, url: `/transactions/${existing.id}`, duplicate: true });

	const ids = await resolveReceipt(input.warehouse, input.supplier, input.lines.map((l) => l.sku));
	if (!ids.warehouseId) return badRequest(`unknown warehouse code ${input.warehouse}`);
	if (!ids.supplierId) return badRequest(`unknown supplier ${input.supplier}`);
	const missing = input.lines.filter((l) => !ids.productIds.has(l.sku)).map((l) => l.sku);
	if (missing.length) return badRequest(`unknown SKU ${missing.join(", ")}`);

	const result = await createTransaction(
		actor,
		{
			type: "in",
			warehouseId: ids.warehouseId,
			supplierId: ids.supplierId,
			note,
			lines: input.lines.map((l) => ({ productId: ids.productIds.get(l.sku)!, quantity: l.quantity, unitCost: l.unitCost })),
		},
		undefined,
		{ via: "copilot" },
	);
	if (!result.ok) return Response.json({ error: result.error }, { status: 422 });
	return Response.json({ ...result.data, url: `/transactions/${result.data.id}` }, { status: 201 });
}
