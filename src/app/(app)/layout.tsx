import { Boxes } from "lucide-react";
import Link from "next/link";
import { CopilotButton } from "@/components/app/copilot-links";
import { MobileNav } from "@/components/app/mobile-nav";
import { NewTransactionMenu } from "@/components/app/new-transaction-menu";
import { NotificationsBell } from "@/components/app/notifications-bell";
import { RoleSwitcher } from "@/components/app/role-switcher";
import { ScrollToTop } from "@/components/app/scroll-to-top";
import { SidebarNav } from "@/components/app/sidebar-nav";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getI18n } from "@/i18n/server";
import { requireUser } from "@/server/auth";
import { getShellData } from "@/server/queries/shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
	const user = await requireUser();
	const [shell, { t }] = await Promise.all([getShellData(user.id), getI18n()]);

	return (
		<div className="min-h-svh bg-muted/30 lg:grid lg:grid-cols-[240px_1fr]">
			<ScrollToTop />
			<aside className="sticky top-0 hidden h-svh flex-col border-r bg-background p-4 lg:flex">
				<Link href="/dashboard" className="mb-8 flex items-center gap-2 px-2 font-semibold">
					<span className="grid size-8 place-items-center rounded-lg bg-emerald-600 text-white">
						<Boxes className="size-4" />
					</span>
					Gudangku
				</Link>
				<SidebarNav role={user.role} pendingCount={shell.pendingCount} />
				<div className="mt-auto rounded-xl border border-dashed bg-muted/40 p-3 text-xs text-muted-foreground">
					{t.nav.resetNote}
				</div>
			</aside>

			<div className="min-w-0">
				<header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
					<MobileNav role={user.role} pendingCount={shell.pendingCount} />
					<div className="flex-1" />
					<LanguageSwitcher className="hidden sm:inline-flex" />
					<CopilotButton role={user.role} />
					<NewTransactionMenu />
					<NotificationsBell items={shell.notifications} unread={shell.unreadCount} />
					<RoleSwitcher
						current={{ id: user.id, name: user.name, role: user.role }}
						users={shell.demoUsers.map((u) => ({ id: u.id, name: u.name, role: u.role }))}
					/>
				</header>
				<main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
			</div>
		</div>
	);
}
