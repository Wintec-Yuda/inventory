"use client";

import { Check, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { approveTransactionAction, rejectTransactionAction } from "@/server/actions/transactions";

export function DecisionPanel({ id, number, isOwn }: { id: string; number: string; isOwn: boolean }) {
	const router = useRouter();
	const [pending, start] = useTransition();
	const [rejecting, setRejecting] = useState(false);
	const [reason, setReason] = useState("");

	if (isOwn) {
		return (
			<p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
				You created this request, so someone else has to approve it. Switch role from the top-right menu to try it.
			</p>
		);
	}

	const approve = () =>
		start(async () => {
			const res = await approveTransactionAction(id);
			if (!res.ok) return void toast.error(res.error);
			toast.success(`${number} approved and posted`);
			router.refresh();
		});

	const reject = () =>
		start(async () => {
			const res = await rejectTransactionAction(id, reason);
			if (!res.ok) return void toast.error(res.error);
			toast.success(`${number} rejected`);
			setRejecting(false);
			router.refresh();
		});

	return (
		<div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
			<p className="text-sm font-semibold text-amber-950">Waiting for your decision</p>
			<p className="mt-1 text-xs text-amber-900/80">Approving posts it to the ledger. If stock changed since the request and is now short, posting will fail and nothing changes.</p>
			{rejecting ? (
				<div className="mt-3 space-y-2">
					<textarea
						autoFocus
						value={reason}
						onChange={(e) => setReason(e.target.value)}
						maxLength={500}
						rows={3}
						placeholder="Reason for rejecting (sent to the requester)"
						className="w-full rounded-lg border bg-background p-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
					/>
					<div className="flex gap-2">
						<Button variant="destructive" onClick={reject} disabled={pending || reason.trim().length < 3}>
							{pending && <Loader2 className="size-4 animate-spin" />} Reject
						</Button>
						<Button variant="ghost" onClick={() => setRejecting(false)} disabled={pending}>
							Cancel
						</Button>
					</div>
				</div>
			) : (
				<div className="mt-3 flex gap-2">
					<Button onClick={approve} disabled={pending} className="bg-emerald-600 text-white hover:bg-emerald-700">
						{pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Approve & post
					</Button>
					<Button variant="outline" onClick={() => setRejecting(true)} disabled={pending}>
						<X className="size-4" /> Reject
					</Button>
				</div>
			)}
		</div>
	);
}
