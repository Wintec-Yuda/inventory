import { asc } from "drizzle-orm";
import {
	ArrowDownToLine,
	ArrowLeftRight,
	ArrowRight,
	Bell,
	Boxes,
	ClipboardCheck,
	ClipboardList,
	Database,
	FileSpreadsheet,
	History,
	LayoutDashboard,
	Lock,
	ScrollText,
	ShieldCheck,
	Smartphone,
	UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/landing/reveal";
import { signInAs } from "@/server/actions/session";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { users, type Role } from "@/server/db/schema";

export const metadata: Metadata = {
	title: { absolute: "Gudangku — Multi-warehouse inventory demo" },
};
export const dynamic = "force-dynamic";

const GITHUB = "https://github.com/Wintec-Yuda/inventory";
const PORTFOLIO = "https://yuda-rais.vercel.app";

function GithubIcon({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
			<path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .5Z" />
		</svg>
	);
}

const PROBLEMS = [
	{
		problem: "Spreadsheet stock never matches the shelf.",
		answer: "Stock is a ledger, not an editable number. Every unit in or out is a movement you can trace.",
		icon: ScrollText,
	},
	{
		problem: "Large orders leave the warehouse without anyone signing off.",
		answer: "Stock-outs above 50 units and every stock count wait for a manager. Nobody approves their own request.",
		icon: ClipboardCheck,
	},
	{
		problem: "When numbers change, nobody knows who changed them.",
		answer: "An audit log records who did what and when, down to the before and after value of each field.",
		icon: History,
	},
];

const FLOW = [
	{ who: "Staff", what: "Requests 70 units out of the Surabaya warehouse", icon: UserRound, tone: "bg-emerald-50 text-emerald-700" },
	{ who: "System", what: "Over 50 units — holds it and notifies managers", icon: Bell, tone: "bg-amber-50 text-amber-700" },
	{ who: "Manager", what: "Reviews live stock, then approves or rejects with a reason", icon: ClipboardCheck, tone: "bg-sky-50 text-sky-700" },
	{ who: "Database", what: "Posts it atomically — or refuses if stock ran short meanwhile", icon: Database, tone: "bg-violet-50 text-violet-700" },
];

const FEATURES = [
	{ icon: LayoutDashboard, title: "Dashboard", text: "Stock value, low-stock alerts, pending approvals and a 30-day movement chart." },
	{ icon: Boxes, title: "Products & stock card", text: "Live stock per warehouse and every movement with a running balance." },
	{ icon: ArrowDownToLine, title: "Stock in & out", text: "Receipts record unit cost; stock-outs are valued at moving-average cost." },
	{ icon: ArrowLeftRight, title: "Transfers", text: "Move goods between warehouses in one transaction, both sides or neither." },
	{ icon: ClipboardList, title: "Stock counts", text: "Enter what is on the shelf; the system books the difference after approval." },
	{ icon: Bell, title: "Notifications", text: "Approval requests, decisions and products dropping below minimum stock." },
	{ icon: FileSpreadsheet, title: "CSV export", text: "Products and transactions, filtered the way you see them on screen." },
	{ icon: Smartphone, title: "Works on a phone", text: "Record a stock count while walking the aisles." },
];

const ROLES: Record<Role, { icon: typeof UserRound; title: string; try: string[] }> = {
	staff: {
		icon: UserRound,
		title: "Warehouse operator",
		try: ["Request more than 50 units — watch it wait for approval", "Try taking more than is in stock"],
	},
	manager: {
		icon: ClipboardCheck,
		title: "Warehouse manager",
		try: ["Approve or reject the 2 requests waiting today", "Open a product's stock card"],
	},
	admin: {
		icon: ShieldCheck,
		title: "System administrator",
		try: ["Add a product, supplier or warehouse", "See before/after values in the audit log"],
	},
};
const ORDER: Role[] = ["staff", "manager", "admin"];

const SQL = `-- post_transaction(): every stock change goes through here

-- 1. lock each product × warehouse, always in the same order
FOR k IN SELECT DISTINCT product_id, warehouse_id … ORDER BY 1, 2 LOOP
  PERFORM pg_advisory_xact_lock(hashtextextended(k::text, 0));
END LOOP;

-- 2. read stock only after holding the lock
SELECT quantity, avg_cost INTO v_qty, v_cost
FROM stock_levels WHERE …;

-- 3. too little? the whole transaction rolls back
IF v_qty < it.quantity THEN
  RAISE EXCEPTION 'INSUFFICIENT_STOCK';
END IF;`;

export default async function LandingPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
	const [{ next }, current] = await Promise.all([searchParams, getCurrentUser()]);
	const demoUsers = (await db.select().from(users).orderBy(asc(users.email))).sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role));
	const target = next?.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";

	return (
		<div className="min-h-svh bg-background text-foreground">
			{/* ───── header ───── */}
			<header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
				<div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
					<Link href="/" className="flex items-center gap-2 font-semibold">
						<span className="grid size-8 place-items-center rounded-lg bg-emerald-600 text-white">
							<Boxes className="size-4" />
						</span>
						Gudangku
					</Link>
					<nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
						<a href="#how" className="hover:text-foreground">
							How it works
						</a>
						<a href="#features" className="hover:text-foreground">
							Features
						</a>
						<a href="#engineering" className="hover:text-foreground">
							Under the hood
						</a>
					</nav>
					<div className="ml-auto flex items-center gap-2">
						<a href={GITHUB} target="_blank" rel="noreferrer" aria-label="Source code on GitHub" className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
							<GithubIcon className="size-5" />
						</a>
						{current ? (
							<Link href="/dashboard" className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700">
								Open app
							</Link>
						) : (
							<a href="#demo" className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700">
								Try the demo
							</a>
						)}
					</div>
				</div>
			</header>

			<main>
				{/* ───── hero ───── */}
				<section className="relative overflow-hidden">
					<div className="pointer-events-none absolute inset-x-0 -top-40 h-[36rem] bg-[radial-gradient(ellipse_at_top,var(--color-emerald-100),transparent_65%)]" />
					<div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:pt-14 lg:pb-24">
						<div className="animate-in duration-700 fade-in slide-in-from-bottom-4">
							<p className="inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 text-xs font-medium text-muted-foreground">
								<span className="size-1.5 animate-pulse rounded-full bg-emerald-500" /> Live demo · resets every night
							</p>
							<h1 className="mt-5 text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl lg:text-[3.4rem]">
								Inventory you can trust, across every warehouse.
							</h1>
							<p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
								Gudangku tracks stock in, out and between warehouses, makes big stock-outs wait for a manager, and keeps a full audit
								trail. The database itself guarantees stock never goes negative.
							</p>
							<div className="mt-8 flex flex-wrap gap-3">
								{current ? (
									<Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-medium text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700">
										Continue as <span className="capitalize">{current.role}</span> <ArrowRight className="size-4" />
									</Link>
								) : (
									<a href="#demo" className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-medium text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700">
										Try the live demo <ArrowRight className="size-4" />
									</a>
								)}
								<a href={GITHUB} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border bg-background px-5 py-3 font-medium hover:bg-muted">
									<GithubIcon className="size-4" /> View the code
								</a>
							</div>
							<dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t pt-6">
								{[
									["3", "warehouses"],
									["60", "products"],
									["90 days", "of history"],
								].map(([v, l]) => (
									<div key={l}>
										<dt className="sr-only">{l}</dt>
										<dd className="text-2xl font-semibold tracking-tight">{v}</dd>
										<dd className="text-sm text-muted-foreground">{l}</dd>
									</div>
								))}
							</dl>
						</div>

						<div className="relative animate-in delay-150 duration-1000 fill-mode-both fade-in slide-in-from-bottom-8">
							<div className="overflow-hidden rounded-2xl border bg-background shadow-2xl shadow-emerald-900/10 ring-1 ring-black/5">
								<div className="flex items-center gap-1.5 border-b bg-muted/60 px-3 py-2.5">
									<span className="size-2.5 rounded-full bg-red-400/80" />
									<span className="size-2.5 rounded-full bg-amber-400/80" />
									<span className="size-2.5 rounded-full bg-emerald-400/80" />
									<span className="ml-3 truncate rounded-md bg-background px-2 py-0.5 text-[11px] text-muted-foreground">gudangku · dashboard</span>
								</div>
								<Image
									src="/screenshots/dashboard.jpg"
									alt="Gudangku dashboard with stock value, low-stock count, approvals and a 30-day movement chart"
									width={2880}
									height={1800}
									priority
									sizes="(min-width: 1024px) 640px, 100vw"
									className="h-auto w-full"
								/>
							</div>
							<div className="absolute -bottom-8 -left-4 hidden w-36 overflow-hidden rounded-[1.4rem] border-4 border-zinc-900 bg-zinc-900 shadow-2xl sm:block lg:-left-8">
								<Image src="/screenshots/mobile.jpg" alt="Gudangku dashboard on a phone" width={780} height={1688} sizes="144px" className="h-auto w-full rounded-[1.05rem]" />
							</div>
						</div>
					</div>
				</section>

				{/* ───── problems ───── */}
				<section className="border-y bg-muted/40">
					<div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<p className="text-sm font-semibold text-emerald-700">Why it exists</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-balance">Three problems every warehouse team knows.</h2>
						</Reveal>
						<div className="mt-10 grid gap-4 md:grid-cols-3">
							{PROBLEMS.map((p, i) => (
								<Reveal key={p.problem} delay={i * 120}>
									<div className="h-full rounded-2xl border bg-background p-6">
										<p className="text-sm text-muted-foreground line-through decoration-red-300">{p.problem}</p>
										<div className="mt-5 flex gap-3">
											<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
												<p.icon className="size-4.5" />
											</span>
											<p className="font-medium text-pretty">{p.answer}</p>
										</div>
									</div>
								</Reveal>
							))}
						</div>
					</div>
				</section>

				{/* ───── how it works ───── */}
				<section id="how" className="scroll-mt-16">
					<div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<p className="text-sm font-semibold text-emerald-700">How it works</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-balance">One request, from the warehouse floor to the ledger.</h2>
						</Reveal>
						<ol className="mt-10 grid gap-3 md:grid-cols-4">
							{FLOW.map((s, i) => (
								<li key={s.who} className="relative">
									<Reveal delay={i * 120} className="h-full">
										<div className="h-full rounded-2xl border bg-background p-5">
											<div className="flex items-center gap-3">
												<span className={`grid size-10 place-items-center rounded-xl ${s.tone}`}>
													<s.icon className="size-5" />
												</span>
												<span className="text-xs font-medium text-muted-foreground">Step {i + 1}</span>
											</div>
											<p className="mt-4 font-semibold">{s.who}</p>
											<p className="mt-1 text-sm text-muted-foreground">{s.what}</p>
										</div>
									</Reveal>
									{i < FLOW.length - 1 && (
										<ArrowRight className="absolute top-1/2 -right-3 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-background text-muted-foreground md:block" />
									)}
								</li>
							))}
						</ol>
						<Reveal delay={200}>
							<div className="mt-10 overflow-hidden rounded-2xl border bg-background shadow-lg shadow-black/5">
								<Image
									src="/screenshots/approval.jpg"
									alt="A pending stock-out with live available stock and Approve / Reject buttons"
									width={2880}
									height={1120}
									sizes="(min-width: 1152px) 1104px, 100vw"
									className="h-auto w-full"
								/>
							</div>
						</Reveal>
					</div>
				</section>

				{/* ───── features ───── */}
				<section id="features" className="scroll-mt-16 border-y bg-muted/40">
					<div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<p className="text-sm font-semibold text-emerald-700">Features</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-balance">Everything a small multi-warehouse business runs on.</h2>
						</Reveal>
						<div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
							{FEATURES.map((f, i) => (
								<Reveal key={f.title} delay={(i % 4) * 80}>
									<div className="h-full rounded-2xl border bg-background p-5 transition hover:-translate-y-0.5 hover:shadow-md">
										<f.icon className="size-5 text-emerald-600" />
										<p className="mt-3 font-semibold">{f.title}</p>
										<p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
									</div>
								</Reveal>
							))}
						</div>
						<Reveal delay={150}>
							<div className="mt-10 overflow-hidden rounded-2xl border bg-background shadow-lg shadow-black/5">
								<Image
									src="/screenshots/stock-card.jpg"
									alt="Product page with stock per warehouse and a stock card with running balance"
									width={2880}
									height={1800}
									sizes="(min-width: 1152px) 1104px, 100vw"
									className="h-auto w-full"
								/>
							</div>
						</Reveal>
					</div>
				</section>

				{/* ───── engineering ───── */}
				<section id="engineering" className="scroll-mt-16 bg-zinc-950 text-zinc-100">
					<div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
						<Reveal>
							<p className="text-sm font-semibold text-emerald-400">Under the hood</p>
							<h2 className="mt-2 text-3xl font-semibold tracking-tight text-balance">Correct even when ten people press “Post” at once.</h2>
							<ul className="mt-8 space-y-5 text-zinc-300">
								{[
									{ icon: ScrollText, t: "Append-only ledger", d: "Stock is the sum of movements. Nothing is overwritten, so history can always be replayed." },
									{ icon: Lock, t: "Locks in the database", d: "One Postgres function posts every transaction, taking advisory locks per product × warehouse before it checks stock." },
									{ icon: Database, t: "Moving-average cost", d: "Stock-outs are valued at the average cost at posting time, kept to 6 decimals so no rupiah is lost to rounding." },
									{ icon: ShieldCheck, t: "Tested against real Postgres", d: "Integration tests race 8 stock-outs for the same 10 units: exactly 3 succeed, stock never goes negative." },
								].map((x) => (
									<li key={x.t} className="flex gap-4">
										<x.icon className="mt-0.5 size-5 shrink-0 text-emerald-400" />
										<span>
											<span className="block font-medium text-zinc-50">{x.t}</span>
											<span className="text-sm">{x.d}</span>
										</span>
									</li>
								))}
							</ul>
						</Reveal>
						<Reveal delay={150}>
							<div className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl">
								<div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs text-zinc-400">
									<span className="font-mono">drizzle/0001_stock_logic.sql</span>
									<span>PostgreSQL</span>
								</div>
								<pre className="overflow-x-auto p-4 text-[12.5px] leading-relaxed">
									<code className="font-mono text-zinc-300">{SQL}</code>
								</pre>
							</div>
							<div className="mt-6 flex flex-wrap gap-2">
								{["Next.js 15", "React 19", "TypeScript", "PostgreSQL", "Drizzle ORM", "Tailwind CSS", "Zod", "Vitest", "Vercel"].map((t) => (
									<span key={t} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300">
										{t}
									</span>
								))}
							</div>
						</Reveal>
					</div>
				</section>

				{/* ───── demo / role picker ───── */}
				<section id="demo" className="relative scroll-mt-16 overflow-hidden">
					<div className="pointer-events-none absolute inset-x-0 bottom-0 h-96 bg-[radial-gradient(ellipse_at_bottom,var(--color-emerald-100),transparent_65%)]" />
					<div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<p className="text-sm font-semibold text-emerald-700">Try it yourself</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-balance">Pick a role. No sign-up, no password.</h2>
							<p className="mt-3 max-w-2xl text-muted-foreground">
								You can switch roles any time from the top-right menu — the best way to see the approval flow from both sides.
							</p>
						</Reveal>
						<div className="mt-10 grid gap-4 md:grid-cols-3">
							{demoUsers.map((u, i) => {
								const info = ROLES[u.role];
								const isCurrent = current?.id === u.id;
								return (
									<Reveal key={u.id} delay={i * 120} className="h-full">
										<form action={signInAs.bind(null, u.id, target)} className="h-full">
											<button
												type="submit"
												className="group flex h-full w-full flex-col rounded-2xl border bg-background p-6 text-left shadow-sm transition hover:-translate-y-1 hover:border-emerald-500/60 hover:shadow-lg focus-visible:ring-3 focus-visible:ring-emerald-500/40 focus-visible:outline-none"
											>
												<div className="flex items-center justify-between">
													<span className="grid size-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
														<info.icon className="size-5" />
													</span>
													{isCurrent && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Current</span>}
												</div>
												<p className="mt-5 text-lg font-semibold">
													Enter as <span className="capitalize">{u.role}</span>
												</p>
												<p className="text-sm text-muted-foreground">
													{u.name} · {info.title}
												</p>
												<p className="mt-5 text-xs font-medium tracking-wide text-muted-foreground uppercase">Try this</p>
												<ul className="mt-2 flex-1 space-y-1.5 text-sm">
													{info.try.map((c) => (
														<li key={c} className="flex gap-2">
															<span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald-500" />
															{c}
														</li>
													))}
												</ul>
												<span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
													Open the app <ArrowRight className="size-4 transition group-hover:translate-x-1" />
												</span>
											</button>
										</form>
									</Reveal>
								);
							})}
						</div>
					</div>
				</section>
			</main>

			<footer className="border-t">
				<div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:px-6">
					<p>
						Built by{" "}
						<a href={PORTFOLIO} target="_blank" rel="noreferrer" className="font-medium text-foreground hover:underline">
							Mochamad Yuda Trinurais
						</a>{" "}
						· a portfolio project. All companies and people in the demo are fictional.
					</p>
					<div className="flex gap-4">
						<a href={GITHUB} target="_blank" rel="noreferrer" className="hover:text-foreground">
							Source code
						</a>
						<a href={PORTFOLIO} target="_blank" rel="noreferrer" className="hover:text-foreground">
							Portfolio
						</a>
					</div>
				</div>
			</footer>
		</div>
	);
}
