"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { deleteMasterRecord } from "@/server/actions/master";

export function DeleteButton({ entity, id, label }: { entity: "category" | "supplier" | "warehouse"; id: string; label: string }) {
	const router = useRouter();
	const [pending, start] = useTransition();
	return (
		<button
			type="button"
			disabled={pending}
			aria-label={`Delete ${label}`}
			className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
			onClick={() => {
				if (!confirm(`Delete "${label}"? This cannot be undone.`)) return;
				start(async () => {
					const res = await deleteMasterRecord(entity, id);
					if (res?.error) toast.error(res.error);
					else {
						toast.success(`${label} deleted`);
						router.refresh();
					}
				});
			}}
		>
			<Trash2 className="size-4" />
		</button>
	);
}
