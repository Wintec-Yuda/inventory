"use client";

import { Boxes, Menu } from "lucide-react";
import { useState } from "react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Role } from "@/server/db/schema";
import { SidebarNav } from "./sidebar-nav";

export function MobileNav({ role, pendingCount }: { role: Role; pendingCount: number }) {
	const [open, setOpen] = useState(false);
	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<SheetTrigger aria-label="Open menu" className="grid size-9 place-items-center rounded-lg border bg-background lg:hidden">
				<Menu className="size-4" />
			</SheetTrigger>
			<SheetContent side="left" className="w-72 p-4">
				<SheetTitle className="mb-6 flex items-center gap-2">
					<span className="grid size-8 place-items-center rounded-lg bg-emerald-600 text-white">
						<Boxes className="size-4" />
					</span>
					Gudangku
				</SheetTitle>
				<SidebarNav role={role} pendingCount={pendingCount} onNavigate={() => setOpen(false)} />
			</SheetContent>
		</Sheet>
	);
}
