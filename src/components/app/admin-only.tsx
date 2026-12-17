import { ShieldCheck } from "lucide-react";

export function AdminOnly() {
	return (
		<div className="mx-auto max-w-md rounded-2xl border bg-background px-6 py-14 text-center">
			<ShieldCheck className="mx-auto size-10 text-violet-500" />
			<p className="mt-3 font-medium">Admins only</p>
			<p className="mt-1 text-sm text-muted-foreground">Master data can only be changed by an admin. Switch to Admin from the top-right menu to try it.</p>
		</div>
	);
}
