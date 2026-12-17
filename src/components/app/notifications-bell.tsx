"use client";

import { AlertTriangle, Bell, CheckCircle2, ClipboardCheck, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/i18n/client";
import type { NotificationData } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { markAllNotificationsRead, markNotificationRead } from "@/server/actions/notifications";

type Item = { id: string; type: string; title: string; body: string | null; data: unknown; link: string | null; readAt: Date | null; createdAt: Date };

const ICON: Record<string, { icon: typeof Bell; className: string }> = {
	approval_request: { icon: ClipboardCheck, className: "text-amber-600 bg-amber-50" },
	approved: { icon: CheckCircle2, className: "text-emerald-600 bg-emerald-50" },
	rejected: { icon: XCircle, className: "text-red-600 bg-red-50" },
	low_stock: { icon: AlertTriangle, className: "text-orange-600 bg-orange-50" },
};

export function NotificationsBell({ items, unread }: { items: Item[]; unread: number }) {
	const router = useRouter();
	const [, start] = useTransition();
	const { t, f } = useI18n();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label={t.shell.notificationsLabel(unread)}
				className="relative grid size-9 place-items-center rounded-lg border bg-background transition hover:bg-muted"
			>
				<Bell className="size-4" />
				{unread > 0 && (
					<span className="absolute -top-1 -right-1 grid min-w-4.5 place-items-center rounded-full bg-red-500 px-1 text-[10px] leading-4.5 font-semibold text-white">
						{unread > 9 ? "9+" : unread}
					</span>
				)}
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-[22rem] p-0">
				<div className="flex items-center justify-between px-3 py-2.5">
					<p className="text-sm font-semibold">{t.shell.notifications}</p>
					{unread > 0 && (
						<button className="text-xs text-emerald-700 hover:underline" onClick={() => start(() => markAllNotificationsRead())}>
							{t.shell.markAllRead}
						</button>
					)}
				</div>
				<DropdownMenuSeparator className="m-0" />
				{items.length === 0 ? (
					<p className="px-3 py-8 text-center text-sm text-muted-foreground">{t.shell.caughtUp}</p>
				) : (
					<div className="max-h-96 overflow-y-auto p-1">
						{items.map((n) => {
							const meta = ICON[n.type] ?? { icon: Bell, className: "text-muted-foreground bg-muted" };
							const Icon = meta.icon;
							// Rendered from structured data in the reader's language; stored text is the fallback.
							const text = (n.data ? t.notification(n.type, n.data as NotificationData) : null) ?? { title: n.title, body: n.body ?? undefined };
							return (
								<DropdownMenuItem
									key={n.id}
									className={cn("items-start gap-3 rounded-md p-2.5", !n.readAt && "bg-emerald-50/60")}
									onClick={() =>
										start(async () => {
											if (!n.readAt) await markNotificationRead(n.id);
											if (n.link) router.push(n.link);
										})
									}
								>
									<span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg", meta.className)}>
										<Icon className="size-4" />
									</span>
									<span className="min-w-0 flex-1">
										<span className="block text-sm leading-snug font-medium">{text.title}</span>
										{text.body && <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{text.body}</span>}
										<span className="mt-1 block text-[11px] text-muted-foreground">{f.timeAgo(n.createdAt)}</span>
									</span>
									{!n.readAt && <span className="mt-2 size-2 shrink-0 rounded-full bg-emerald-500" />}
								</DropdownMenuItem>
							);
						})}
					</div>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
