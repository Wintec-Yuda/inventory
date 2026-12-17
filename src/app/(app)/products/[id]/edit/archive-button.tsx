"use client";

import { Archive, ArchiveRestore, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setProductArchived } from "@/server/actions/master";

export function ArchiveButton({ id, archived }: { id: string; archived: boolean }) {
	const router = useRouter();
	const [pending, start] = useTransition();
	return (
		<Button
			variant="outline"
			disabled={pending}
			onClick={() =>
				start(async () => {
					const res = await setProductArchived(id, !archived);
					if (res?.error) return void toast.error(res.error);
					toast.success(res?.message);
					router.push(`/products/${id}`);
				})
			}
		>
			{pending ? <Loader2 className="size-4 animate-spin" /> : archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
			{archived ? "Restore product" : "Archive product"}
		</Button>
	);
}
