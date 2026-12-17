"use server";

import { revalidatePath } from "next/cache";
import { getI18n } from "@/i18n/server";
import { can } from "@/lib/rules";
import { requireUser } from "../auth";
import * as workflow from "../transactions";

export async function createTransactionAction(input: workflow.TransactionInput) {
	const [user, { t }] = await Promise.all([requireUser(), getI18n()]);
	const result = await workflow.createTransaction(user, input, t);
	if (result.ok) revalidatePath("/", "layout");
	return result;
}

export async function approveTransactionAction(id: string) {
	const [user, { t }] = await Promise.all([requireUser(), getI18n()]);
	if (!can.approve(user.role)) return { ok: false as const, error: t.errors.onlyApprovers };
	const result = await workflow.approveTransaction(user, id, t);
	if (result.ok) revalidatePath("/", "layout");
	return result;
}

export async function rejectTransactionAction(id: string, reason: string) {
	const [user, { t }] = await Promise.all([requireUser(), getI18n()]);
	if (!can.approve(user.role)) return { ok: false as const, error: t.errors.onlyApprovers };
	const result = await workflow.rejectTransaction(user, id, reason, t);
	if (result.ok) revalidatePath("/", "layout");
	return result;
}
