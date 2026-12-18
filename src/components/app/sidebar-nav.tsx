"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { Role } from "@/server/db/schema";
import { CopilotNavLink } from "./copilot-links";
import { NAV } from "./nav";

export function SidebarNav({ role, pendingCount, onNavigate }: { role: Role; pendingCount: number; onNavigate?: () => void }) {
	const pathname = usePathname();
	const { t } = useI18n();

	return (
		<nav className="flex flex-col gap-5">
			{NAV.map((section, i) => {
				const items = section.items.filter((item) => !item.roles || item.roles.includes(role));
				if (!items.length) return null;
				return (
					<div key={i}>
						{section.title && (
							<p className="mb-1.5 px-3 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{t.nav[section.title]}</p>
						)}
						<ul className="space-y-0.5">
							{items.map((item) => {
								const active = pathname === item.href || pathname.startsWith(item.href + "/");
								const Icon = item.icon;
								return (
									<li key={item.href}>
										<Link
											href={item.href}
											onClick={onNavigate}
											className={cn(
												"flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
												active ? "bg-emerald-50 font-medium text-emerald-800" : "text-muted-foreground hover:bg-muted hover:text-foreground",
											)}
										>
											<Icon className="size-4" />
											<span className="flex-1">{t.nav[item.label]}</span>
											{item.badge === "pending" && pendingCount > 0 && (
												<span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] leading-none font-semibold text-white">
													{pendingCount}
												</span>
											)}
										</Link>
									</li>
								);
							})}
						</ul>
					</div>
				);
			})}
			<div>
				<p className="mb-1.5 px-3 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">AI</p>
				<CopilotNavLink role={role} onNavigate={onNavigate} />
			</div>
		</nav>
	);
}
