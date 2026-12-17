"use client";

import { Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import type { Role } from "@/server/db/schema";

const KEY = "demo-guide-dismissed";

export function DemoGuide({ role }: { role: Role }) {
	const [open, setOpen] = useState(false);
	const { t } = useI18n();
	useEffect(() => setOpen(sessionStorage.getItem(KEY) !== "1"), []);
	if (!open) return null;

	return (
		<div className="relative mb-6 overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-5">
			<button
				aria-label={t.guide.hide}
				onClick={() => {
					sessionStorage.setItem(KEY, "1");
					setOpen(false);
				}}
				className="absolute top-3 right-3 grid size-7 place-items-center rounded-md text-emerald-800/60 hover:bg-emerald-100 hover:text-emerald-900"
			>
				<X className="size-4" />
			</button>
			<p className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
				<Sparkles className="size-4" /> {t.guide.title} {t.roles[role]}
			</p>
			<ol className="mt-3 grid gap-2 text-sm text-emerald-950/80 md:grid-cols-3">
				{t.guide.steps[role].map((s, i) => (
					<li key={i} className="flex gap-2.5">
						<span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-[11px] font-semibold text-white">{i + 1}</span>
						<span>{s}</span>
					</li>
				))}
			</ol>
		</div>
	);
}
