"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { TRANSACTION_ACTIONS } from "./transaction-actions";

export function NewTransactionMenu() {
	const { t } = useI18n();
	return (
		<DropdownMenu>
			<DropdownMenuTrigger className={cn(buttonVariants({ size: "lg" }), "bg-emerald-600 text-white hover:bg-emerald-700")}>
				<Plus className="size-4" />
				<span className="hidden sm:inline">{t.shell.newTransaction}</span>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-64">
				{TRANSACTION_ACTIONS.map((a) => (
					<DropdownMenuItem key={a.type} className="gap-3 py-2" render={<Link href={`/transactions/new?type=${a.type}`} />}>
						<a.icon className="size-4 text-emerald-700" />
						<span className="leading-tight">
							<span className="block font-medium">{t.types[a.type]}</span>
							<span className="block text-xs text-muted-foreground">{t.typeHints[a.type]}</span>
						</span>
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
