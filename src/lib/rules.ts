// Business rules shared by the server and the UI.
import type { Role, TransactionType } from "@/server/db/schema";

/** Stock-outs above this total quantity need a manager's approval. */
export const APPROVAL_QTY_THRESHOLD = 50;

export function requiresApproval(type: TransactionType, totalQty: number) {
	if (type === "opname") return true;
	if (type === "out") return totalQty > APPROVAL_QTY_THRESHOLD;
	return false;
}

export const can = {
	approve: (role: Role) => role === "manager" || role === "admin",
	manageMasterData: (role: Role) => role === "admin",
	viewAudit: (role: Role) => role === "manager" || role === "admin",
};

export const TYPE_LABEL: Record<TransactionType, string> = {
	in: "Stock in",
	out: "Stock out",
	transfer: "Transfer",
	opname: "Stock count",
};
