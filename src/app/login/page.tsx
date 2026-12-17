import { asc } from "drizzle-orm";
import { ArrowRight, Boxes, ClipboardCheck, ShieldCheck, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { db } from "@/server/db";
import { users, type Role } from "@/server/db/schema";
import { signInAs } from "@/server/actions/session";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

const ROLE_INFO: Record<Role, { icon: typeof UserRound; blurb: string; can: string[] }> = {
	staff: {
		icon: UserRound,
		blurb: "Warehouse operator",
		can: ["Record stock in, out, transfers", "Submit stock counts", "See own approval results"],
	},
	manager: {
		icon: ClipboardCheck,
		blurb: "Warehouse manager",
		can: ["Everything Staff can do", "Approve or reject requests", "View the audit log"],
	},
	admin: {
		icon: ShieldCheck,
		blurb: "System administrator",
		can: ["Everything Manager can do", "Manage products & categories", "Manage suppliers & warehouses"],
	},
};

const ORDER: Role[] = ["staff", "manager", "admin"];

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
	const { next } = await searchParams;
	const demoUsers = (await db.select().from(users).orderBy(asc(users.email))).sort(
		(a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role),
	);

	return (
		<main className="relative min-h-svh overflow-hidden bg-muted/40">
			<div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--color-emerald-100),transparent_60%)]" />
			<div className="relative mx-auto flex min-h-svh max-w-5xl flex-col justify-center px-4 py-12">
				<div className="mb-10 max-w-2xl">
					<div className="mb-6 flex items-center gap-2 font-semibold">
						<span className="grid size-9 place-items-center rounded-xl bg-emerald-600 text-white">
							<Boxes className="size-5" />
						</span>
						Gudangku
					</div>
					<h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Inventory management, one click away.</h1>
					<p className="mt-3 text-muted-foreground sm:text-lg">
						A live demo with 3 warehouses, 60 products and 90 days of history. Pick a role to explore — no password needed.
						Data resets every night.
					</p>
				</div>

				<div className="grid gap-4 md:grid-cols-3">
					{demoUsers.map((u) => {
						const info = ROLE_INFO[u.role];
						const Icon = info.icon;
						return (
							<form key={u.id} action={signInAs.bind(null, u.id, next ?? "/dashboard")}>
								<button
									type="submit"
									className="group flex h-full w-full flex-col rounded-2xl border bg-background p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-500/60 hover:shadow-md focus-visible:ring-3 focus-visible:ring-emerald-500/40 focus-visible:outline-none"
								>
									<div className="flex items-center justify-between">
										<span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
											<Icon className="size-5" />
										</span>
										<ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-emerald-600" />
									</div>
									<p className="mt-4 text-lg font-semibold">
										Sign in as <span className="capitalize">{u.role}</span>
									</p>
									<p className="text-sm text-muted-foreground">
										{u.name} · {info.blurb}
									</p>
									<ul className="mt-4 space-y-1.5 text-sm">
										{info.can.map((c) => (
											<li key={c} className="flex gap-2">
												<span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald-500" />
												{c}
											</li>
										))}
									</ul>
								</button>
							</form>
						);
					})}
				</div>

				<p className="mt-8 text-sm text-muted-foreground">
					Tip: try the approval flow — create a large stock-out as <b>Staff</b>, then switch to <b>Manager</b> from the top
					bar to approve it.
				</p>
			</div>
		</main>
	);
}
