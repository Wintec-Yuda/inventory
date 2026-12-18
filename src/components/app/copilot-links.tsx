"use client";

import { ArrowUpRight, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { copilotHref } from "@/lib/copilot";
import { cn } from "@/lib/utils";
import type { Role } from "@/server/db/schema";

/** Copilot is a separate app, so every link opens it in a new tab and keeps the role and language. */
const external = { target: "_blank", rel: "noreferrer" } as const;

/** Sidebar entry, styled like the other nav items. */
export function CopilotNavLink({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
	const { t, locale } = useI18n();
	return (
		<a
			href={copilotHref("/chat", { role, locale })}
			{...external}
			onClick={onNavigate}
			className="group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-indigo-50 hover:text-indigo-800"
		>
			<Sparkles className="size-4 text-indigo-600" />
			<span className="flex-1">{t.copilot.nav}</span>
			<span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-indigo-700 ring-1 ring-indigo-600/15 ring-inset group-hover:bg-white">
				AI
			</span>
			<ArrowUpRight className="size-3.5 opacity-50" />
		</a>
	);
}

/** Top bar button. */
export function CopilotButton({ role }: { role: Role }) {
	const { t, locale } = useI18n();
	return (
		<a
			href={copilotHref("/chat", { role, locale })}
			{...external}
			title={t.copilot.askHint}
			aria-label={t.copilot.ask}
			className={cn(buttonVariants({ variant: "outline", size: "lg" }), "border-indigo-200 text-indigo-700 hover:bg-indigo-50 hover:text-indigo-800")}
		>
			<Sparkles className="size-4" />
			<span className="hidden md:inline">{t.copilot.ask}</span>
		</a>
	);
}

/** A small "ask Copilot about this" link with a pre-filled question. */
export function AskCopilotLink({ role, q, label, className }: { role: Role; q: string; label: string; className?: string }) {
	const { locale } = useI18n();
	return (
		<a
			href={copilotHref("/chat", { role, locale, q })}
			{...external}
			className={cn("inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 hover:underline", className)}
		>
			<Sparkles className="size-3.5" />
			{label}
		</a>
	);
}
