"use server";

import { revalidatePath } from "next/cache";
import { can } from "@/lib/rules";
import { requireUser } from "../auth";
import * as workflow from "../transactions";

export async function createTransactionAction(input: workflow.TransactionInput) {
	const user = await requireUser();
	const result = await workflow.createTransaction(user, input);
	if (result.ok) revalidatePath("/", "layout");
	return result;
}

export async function approveTransactionAction(id: string) {
	const user = await requireUser();
	if (!can.approve(user.role)) return { ok: false as const, error: "Only managers and admins can approve." };
	const result = await workflow.approveTransaction(user, id);
	if (result.ok) revalidatePath("/", "layout");
	return result;
}

export async function rejectTransactionAction(id: string, reason: string) {
	const user = await requireUser();
	if (!can.approve(user.role)) return { ok: false as const, error: "Only managers and admins can reject." };
	const result = await workflow.rejectTransaction(user, id, reason);
	if (result.ok) revalidatePath("/", "layout");
	return result;
}
