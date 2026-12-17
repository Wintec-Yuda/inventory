"use client";

import { Check, ChevronsUpDown, LogOut } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTransition } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/i18n/client";
import { signInAs, signOut } from "@/server/actions/session";
import type { Role } from "@/server/db/schema";

type DemoUser = { id: string; name: string; role: Role };

const initials = (name: string) =>
	name
		.split(" ")
		.map((w) => w[0])
		.slice(0, 2)
		.join("");

const ROLE_STYLE: Record<Role, string> = {
	admin: "bg-violet-100 text-violet-700",
	manager: "bg-sky-100 text-sky-700",
	staff: "bg-emerald-100 text-emerald-700",
};

export function RoleSwitcher({ current, users }: { current: DemoUser; users: DemoUser[] }) {
	const pathname = usePathname();
	const [pending, start] = useTransition();
	const { t } = useI18n();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				className="flex items-center gap-2 rounded-lg border bg-background px-2 py-1.5 text-left text-sm transition hover:bg-muted disabled:opacity-60"
				disabled={pending}
			>
				<Avatar className="size-7">
					<AvatarFallback className={ROLE_STYLE[current.role]}>{initials(current.name)}</AvatarFallback>
				</Avatar>
				<span className="hidden leading-tight sm:block">
					<span className="block text-xs text-muted-foreground">{t.shell.signedInAs}</span>
					<span className="font-medium">{t.roles[current.role]}</span>
				</span>
				<ChevronsUpDown className="size-3.5 text-muted-foreground" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-64">
				<DropdownMenuGroup>
					<DropdownMenuLabel>{t.shell.switchRole}</DropdownMenuLabel>
					{users.map((u) => (
						<DropdownMenuItem
							key={u.id}
							onClick={() => u.id !== current.id && start(() => signInAs(u.id, pathname))}
							className="gap-2.5"
						>
							<Avatar className="size-7">
								<AvatarFallback className={ROLE_STYLE[u.role]}>{initials(u.name)}</AvatarFallback>
							</Avatar>
							<span className="flex-1 leading-tight">
								<span className="block font-medium">{t.roles[u.role]}</span>
								<span className="block text-xs text-muted-foreground">{u.name}</span>
							</span>
							{u.id === current.id && <Check className="size-4 text-emerald-600" />}
						</DropdownMenuItem>
					))}
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				<DropdownMenuItem onClick={() => start(() => signOut())} className="gap-2.5 text-muted-foreground">
					<LogOut className="size-4" /> {t.shell.signOut}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
