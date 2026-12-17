"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import { deleteMasterRecord } from "@/server/actions/master";

export function DeleteButton({ entity, id, label }: { entity: "category" | "supplier" | "warehouse"; id: string; label: string }) {
	const router = useRouter();
	const [pending, start] = useTransition();
	const { t } = useI18n();
	return (
		<button
			type="button"
			disabled={pending}
			aria-label={t.common.deleteLabel(label)}
			className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
			onClick={() => {
				if (!confirm(t.common.confirmDelete(label))) return;
				start(async () => {
					const res = await deleteMasterRecord(entity, id);
					if (res?.error) toast.error(res.error);
					else {
						toast.success(t.common.deleted(label));
						router.refresh();
					}
				});
			}}
		>
			<Trash2 className="size-4" />
		</button>
	);
}
