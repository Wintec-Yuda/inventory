import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, ClipboardList } from "lucide-react";

export const TRANSACTION_ACTIONS = [
	{ type: "in", label: "Stock in", hint: "Goods received from a supplier", icon: ArrowDownToLine },
	{ type: "out", label: "Stock out", hint: "Goods leaving a warehouse", icon: ArrowUpFromLine },
	{ type: "transfer", label: "Transfer", hint: "Move goods between warehouses", icon: ArrowLeftRight },
	{ type: "opname", label: "Stock count", hint: "Record a physical count", icon: ClipboardList },
] as const;
