"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { FormState } from "@/server/actions/master";

export type Field = {
	name: string;
	label: string;
	type?: "text" | "number" | "email" | "textarea" | "select";
	required?: boolean;
	placeholder?: string;
	hint?: string;
	options?: { value: string; label: string }[];
	className?: string;
	inputMode?: "numeric" | "decimal";
};

const input =
	"w-full rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-red-400 aria-invalid:ring-red-100";

export function MasterForm({
	action,
	fields,
	values,
	submitLabel,
	cancelHref,
	className,
}: {
	action: (state: FormState, fd: FormData) => Promise<FormState>;
	fields: Field[];
	values?: Record<string, unknown>;
	submitLabel: string;
	cancelHref?: string;
	className?: string;
}) {
	const [state, formAction, pending] = useActionState(action, undefined);
	const { t } = useI18n();
	const current = state?.values ?? values;

	useEffect(() => {
		if (state?.error) toast.error(state.error);
		else if (state?.message) toast.info(state.message);
	}, [state]);

	return (
		<form action={formAction} className={cn("grid gap-4 sm:grid-cols-2", className)}>
			{values?.id ? <input type="hidden" name="id" value={String(values.id)} /> : null}
			{fields.map((f) => {
				const error = state?.fieldErrors?.[f.name];
				const common = {
					id: `f-${f.name}`,
					name: f.name,
					defaultValue: current?.[f.name] == null ? "" : String(current[f.name]),
					required: f.required,
					placeholder: f.placeholder,
					"aria-invalid": error ? true : undefined,
					"aria-describedby": error || f.hint ? `f-${f.name}-hint` : undefined,
				};
				return (
					<div key={f.name} className={cn("space-y-1.5", f.className ?? (f.type === "textarea" ? "sm:col-span-2" : ""))}>
						<label htmlFor={common.id} className="text-sm font-medium">
							{f.label}
							{!f.required && <span className="font-normal text-muted-foreground"> {t.common.optional}</span>}
						</label>
						{f.type === "textarea" ? (
							<textarea {...common} rows={3} className={cn(input, "py-2")} />
						) : f.type === "select" ? (
							<select {...common} className={cn(input, "h-10")}>
								<option value="">{t.common.choose}</option>
								{f.options?.map((o) => (
									<option key={o.value} value={o.value}>
										{o.label}
									</option>
								))}
							</select>
						) : (
							<input {...common} type={f.type ?? "text"} inputMode={f.inputMode} step={f.type === "number" ? "any" : undefined} className={cn(input, "h-10")} />
						)}
						{(error || f.hint) && (
							<p id={`f-${f.name}-hint`} className={cn("text-xs", error ? "text-red-600" : "text-muted-foreground")}>
								{error ?? f.hint}
							</p>
						)}
					</div>
				);
			})}
			<div className="flex gap-2 sm:col-span-2">
				<Button type="submit" size="lg" disabled={pending} className="bg-emerald-600 text-white hover:bg-emerald-700">
					{pending && <Loader2 className="size-4 animate-spin" />}
					{submitLabel}
				</Button>
				{cancelHref && (
					<Link href={cancelHref} className="inline-flex h-9 items-center rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
						{t.common.cancel}
					</Link>
				)}
			</div>
		</form>
	);
}
