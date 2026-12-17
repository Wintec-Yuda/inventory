import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, ClipboardList } from "lucide-react";

/** Labels come from the dictionary (t.types / t.typeHints). */
export const TRANSACTION_ACTIONS = [
	{ type: "in", icon: ArrowDownToLine },
	{ type: "out", icon: ArrowUpFromLine },
	{ type: "transfer", icon: ArrowLeftRight },
	{ type: "opname", icon: ClipboardList },
] as const;
