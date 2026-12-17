"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "../auth";
import { audit } from "../audit";
import { db } from "../db";
import { categories, products, suppliers, warehouses } from "../db/schema";

export type FormState =
	| {
			ok?: boolean;
			error?: string;
			fieldErrors?: Record<string, string>;
			message?: string;
			/** What the user submitted, so the form can be refilled after an error (React resets it). */
			values?: Record<string, string>;
	  }
	| undefined;

const optional = z
	.string()
	.trim()
	.max(300)
	.transform((v) => v || null);
const uuid = z.uuid().optional().or(z.literal("").transform(() => undefined));

const schemas = {
	category: z.object({ id: uuid, name: z.string().trim().min(2, "Name is required").max(80), description: optional }),
	supplier: z.object({
		id: uuid,
		name: z.string().trim().min(2, "Name is required").max(120),
		contactName: optional,
		phone: optional,
		email: z
			.string()
			.trim()
			.max(200)
			.refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email")
			.transform((v) => v || null),
		address: optional,
	}),
	warehouse: z.object({
		id: uuid,
		code: z
			.string()
			.trim()
			.toUpperCase()
			.regex(/^[A-Z0-9]{2,6}$/, "2–6 letters or digits"),
		name: z.string().trim().min(2, "Name is required").max(120),
		address: optional,
	}),
	product: z.object({
		id: uuid,
		sku: z
			.string()
			.trim()
			.toUpperCase()
			.regex(/^[A-Z0-9-]{3,30}$/, "Letters, digits and dashes only"),
		barcode: optional,
		name: z.string().trim().min(2, "Name is required").max(160),
		categoryId: z.uuid("Choose a category"),
		unit: z.string().trim().min(1, "Unit is required").max(20),
		defaultCost: z.coerce.number().min(0, "Must be 0 or more").max(1_000_000_000),
		minStock: z.coerce.number().int("Whole number").min(0, "Must be 0 or more").max(1_000_000),
	}),
};

const tables = { category: categories, supplier: suppliers, warehouse: warehouses, product: products } as const;
type Entity = keyof typeof schemas;

const LIST_PATH: Record<Entity, string> = {
	category: "/master/categories",
	supplier: "/master/suppliers",
	warehouse: "/master/warehouses",
	product: "/products",
};

async function requireAdmin(): Promise<{ id: string } | { error: string }> {
	const user = await getCurrentUser();
	if (!user) return { error: "Your session expired. Sign in again." };
	if (user.role !== "admin") return { error: "Only admins can change master data. Switch to Admin from the top-right menu." };
	return user;
}

function pgCode(err: unknown): { code?: string; constraint?: string } {
	for (let e: unknown = err, i = 0; e && i < 4; e = (e as { cause?: unknown }).cause, i++) {
		const pg = e as { code?: string; constraint_name?: string; constraint?: string };
		if (pg.code && /^\d{5}$/.test(pg.code)) return { code: pg.code, constraint: pg.constraint_name ?? pg.constraint };
	}
	return {};
}

/** Only the fields that changed, as { field: [before, after] }. */
function diff(before: Record<string, unknown> | undefined, after: Record<string, unknown>) {
	const out: Record<string, [unknown, unknown]> = {};
	for (const [k, v] of Object.entries(after)) {
		const prev = before?.[k];
		if (String(prev ?? "") !== String(v ?? "")) out[k] = [prev ?? null, v ?? null];
	}
	return out;
}

async function save(entity: Entity, formData: FormData): Promise<FormState> {
	const admin = await requireAdmin();
	if ("error" in admin) return { error: admin.error };

	const submitted = Object.fromEntries([...formData].filter(([k, v]) => !k.startsWith("$") && typeof v === "string")) as Record<string, string>;
	const parsed = schemas[entity].safeParse(submitted);
	if (!parsed.success) {
		const fieldErrors: Record<string, string> = {};
		for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
		return { error: "Please fix the highlighted fields.", fieldErrors, values: submitted };
	}
	const { id, ...values } = parsed.data as { id?: string } & Record<string, unknown>;
	const table = tables[entity];

	let savedId: string;
	try {
		if (id) {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const t = table as any;
			const [before] = await db.select().from(t).where(eq(t.id, id)).limit(1);
			if (!before) return { error: "Not found. It may have been removed.", values: submitted };
			const changes = diff(before as Record<string, unknown>, values);
			if (!Object.keys(changes).length) return { ok: true, message: "No changes." };
			await db.transaction(async (tx) => {
				await tx
					.update(t)
					.set(entity === "product" ? { ...values, updatedAt: new Date() } : values)
					.where(eq(t.id, id));
				await audit(tx, { actorId: admin.id, action: `${entity}.updated`, entity, entityId: id, changes });
			});
			savedId = id;
		} else {
			savedId = await db.transaction(async (tx) => {
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				const [row] = await tx.insert(table as any).values(values).returning();
				const created = row as { id: string };
				await audit(tx, { actorId: admin.id, action: `${entity}.created`, entity, entityId: created.id, changes: values });
				return created.id;
			});
		}
	} catch (err) {
		const { code } = pgCode(err);
		if (code === "23505") {
			const field = entity === "product" ? "sku" : entity === "warehouse" ? "code" : "name";
			return { error: "That value is already in use.", fieldErrors: { [field]: "Already in use" }, values: submitted };
		}
		throw err;
	}

	revalidatePath("/", "layout");
	if (entity === "product") redirect(`/products/${savedId}`);
	redirect(LIST_PATH[entity]);
}

export async function saveCategory(_: FormState, fd: FormData) {
	return save("category", fd);
}
export async function saveSupplier(_: FormState, fd: FormData) {
	return save("supplier", fd);
}
export async function saveWarehouse(_: FormState, fd: FormData) {
	return save("warehouse", fd);
}
export async function saveProduct(_: FormState, fd: FormData) {
	return save("product", fd);
}

export async function deleteMasterRecord(entity: Exclude<Entity, "product">, id: string): Promise<FormState> {
	const admin = await requireAdmin();
	if ("error" in admin) return { error: admin.error };
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const t = tables[entity] as any;
	try {
		await db.transaction(async (tx) => {
			const [row] = await tx.delete(t).where(eq(t.id, id)).returning();
			if (row) await audit(tx, { actorId: admin.id, action: `${entity}.deleted`, entity, entityId: id, changes: row });
		});
	} catch (err) {
		if (pgCode(err).code === "23503") {
			return { error: `This ${entity} is still used by products or transactions, so it can't be deleted.` };
		}
		throw err;
	}
	revalidatePath("/", "layout");
	return { ok: true, message: "Deleted." };
}

/** Products with history are never deleted — they are archived and hidden from new transactions. */
export async function setProductArchived(id: string, archived: boolean): Promise<FormState> {
	const admin = await requireAdmin();
	if ("error" in admin) return { error: admin.error };
	await db.transaction(async (tx) => {
		await tx
			.update(products)
			.set({ archivedAt: archived ? new Date() : null, updatedAt: new Date() })
			.where(eq(products.id, id));
		await audit(tx, { actorId: admin.id, action: archived ? "product.archived" : "product.restored", entity: "product", entityId: id });
	});
	revalidatePath("/", "layout");
	return { ok: true, message: archived ? "Product archived." : "Product restored." };
}
