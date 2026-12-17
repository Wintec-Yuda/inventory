"use client";

import { ShieldCheck } from "lucide-react";
import { useI18n } from "@/i18n/client";

export function AdminOnly() {
	const { t } = useI18n();
	return (
		<div className="mx-auto max-w-md rounded-2xl border bg-background px-6 py-14 text-center">
			<ShieldCheck className="mx-auto size-10 text-violet-500" />
			<p className="mt-3 font-medium">{t.master.adminOnlyTitle}</p>
			<p className="mt-1 text-sm text-muted-foreground">{t.master.adminOnlyText}</p>
		</div>
	);
}
