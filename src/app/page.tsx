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
	Sparkles,
	Workflow,
	MessageSquareText,
	FileCheck2,
	Check,
	UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { copilotHref } from "@/lib/copilot";
import { Reveal } from "@/components/landing/reveal";
import { getI18n } from "@/i18n/server";
import { signInAs } from "@/server/actions/session";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { users, type Role } from "@/server/db/schema";

export async function generateMetadata(): Promise<Metadata> {
	const { t } = await getI18n();
	return { title: { absolute: t.meta.landingTitle } };
}
export const dynamic = "force-dynamic";

const GITHUB = "https://github.com/Wintec-Yuda/inventory";
const PORTFOLIO = "https://m-yuda.vercel.app";

function GithubIcon({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
			<path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .5Z" />
		</svg>
	);
}

const PROBLEM_ICONS = [ScrollText, ClipboardCheck, History];
const FLOW_STYLE = [
	{ icon: UserRound, tone: "bg-emerald-50 text-emerald-700" },
	{ icon: Bell, tone: "bg-amber-50 text-amber-700" },
	{ icon: ClipboardCheck, tone: "bg-sky-50 text-sky-700" },
	{ icon: Database, tone: "bg-violet-50 text-violet-700" },
];
const FEATURE_ICONS = [LayoutDashboard, Boxes, ArrowDownToLine, ArrowLeftRight, ClipboardList, Bell, FileSpreadsheet, Smartphone];
const POINT_ICONS = [ScrollText, Lock, Database, ShieldCheck];
const COPILOT_ICONS = [MessageSquareText, FileCheck2, Workflow];
const ROLE_ICONS: Record<Role, typeof UserRound> = { staff: UserRound, manager: ClipboardCheck, admin: ShieldCheck };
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
	const [{ next }, current, { t, locale }] = await Promise.all([searchParams, getCurrentUser(), getI18n()]);
	const L = t.landing;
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
							{L.nav.how}
						</a>
						<a href="#features" className="hover:text-foreground">
							{L.nav.features}
						</a>
						<a href="#engineering" className="hover:text-foreground">
							{L.nav.engineering}
						</a>
						<a href="#copilot" className="inline-flex items-center gap-1 hover:text-foreground">
							<Sparkles className="size-3.5 text-indigo-600" /> Copilot
						</a>
					</nav>
					<div className="ml-auto flex items-center gap-2">
						<LanguageSwitcher />
						<a href={GITHUB} target="_blank" rel="noreferrer" aria-label={L.github} className="hidden size-9 place-items-center sm:grid rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
							<GithubIcon className="size-5" />
						</a>
						{current ? (
							<Link href="/dashboard" className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium whitespace-nowrap text-white hover:bg-emerald-700">
								{L.openApp}
							</Link>
						) : (
							<a href="#demo" className="rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium whitespace-nowrap text-white hover:bg-emerald-700">
								{L.tryDemo}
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
								<span className="size-1.5 animate-pulse rounded-full bg-emerald-500" /> {L.badge}
							</p>
							<h1 className="mt-5 text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl lg:text-[3.4rem]">
								{L.title}
							</h1>
							<p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
								{L.lead}
							</p>
							<div className="mt-8 flex flex-wrap gap-3">
								{current ? (
									<Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-medium text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700">
										{L.continueAs} {t.roles[current.role]} <ArrowRight className="size-4" />
									</Link>
								) : (
									<a href="#demo" className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-medium text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700">
										{L.tryLive} <ArrowRight className="size-4" />
									</a>
								)}
								<a href={GITHUB} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border bg-background px-5 py-3 font-medium hover:bg-muted">
									<GithubIcon className="size-4" /> {L.viewCode}
								</a>
							</div>
							<dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t pt-6">
								{L.stats.map(([v, l]) => (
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
									alt={L.heroAlt}
									width={2880}
									height={1800}
									priority
									sizes="(min-width: 1024px) 640px, 100vw"
									className="h-auto w-full"
								/>
							</div>
							<div className="absolute -bottom-8 -left-4 hidden w-36 overflow-hidden rounded-[1.4rem] border-4 border-zinc-900 bg-zinc-900 shadow-2xl sm:block lg:-left-8">
								<Image src="/screenshots/mobile.jpg" alt={L.mobileAlt} width={780} height={1688} sizes="144px" className="h-auto w-full rounded-[1.05rem]" />
							</div>
						</div>
					</div>
				</section>

				{/* ───── problems ───── */}
				<section className="border-y bg-muted/40">
					<div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<p className="text-sm font-semibold text-emerald-700">{L.why}</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-balance">{L.whyTitle}</h2>
						</Reveal>
						<div className="mt-10 grid gap-4 md:grid-cols-3">
							{L.problems.map((p, i) => {
								const Icon = PROBLEM_ICONS[i];
								return (
								<Reveal key={i} delay={i * 120}>
									<div className="h-full rounded-2xl border bg-background p-6">
										<p className="text-sm text-muted-foreground line-through decoration-red-300">{p.problem}</p>
										<div className="mt-5 flex gap-3">
											<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
												<Icon className="size-4.5" />
											</span>
											<p className="font-medium text-pretty">{p.answer}</p>
										</div>
									</div>
								</Reveal>
								);
							})}
						</div>
					</div>
				</section>

				{/* ───── how it works ───── */}
				<section id="how" className="scroll-mt-16">
					<div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<p className="text-sm font-semibold text-emerald-700">{L.how}</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-balance">{L.howTitle}</h2>
						</Reveal>
						<ol className="mt-10 grid gap-3 md:grid-cols-4">
							{L.flow.map((s, i) => {
								const { icon: Icon, tone } = FLOW_STYLE[i];
								return (
								<li key={i} className="relative">
									<Reveal delay={i * 120} className="h-full">
										<div className="h-full rounded-2xl border bg-background p-5">
											<div className="flex items-center gap-3">
												<span className={`grid size-10 place-items-center rounded-xl ${tone}`}>
													<Icon className="size-5" />
												</span>
												<span className="text-xs font-medium text-muted-foreground">{L.step(i + 1)}</span>
											</div>
											<p className="mt-4 font-semibold">{s.who}</p>
											<p className="mt-1 text-sm text-muted-foreground">{s.what}</p>
										</div>
									</Reveal>
									{i < L.flow.length - 1 && (
										<ArrowRight className="absolute top-1/2 -right-3 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-background text-muted-foreground md:block" />
									)}
								</li>
								);
							})}
						</ol>
						<Reveal delay={200}>
							<div className="mt-10 overflow-hidden rounded-2xl border bg-background shadow-lg shadow-black/5">
								<Image
									src="/screenshots/approval.jpg"
									alt={L.approvalAlt}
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
							<p className="text-sm font-semibold text-emerald-700">{L.features}</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-balance">{L.featuresTitle}</h2>
						</Reveal>
						<div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
							{L.featureList.map((f, i) => {
								const Icon = FEATURE_ICONS[i];
								return (
								<Reveal key={i} delay={(i % 4) * 80}>
									<div className="h-full rounded-2xl border bg-background p-5 transition hover:-translate-y-0.5 hover:shadow-md">
										<Icon className="size-5 text-emerald-600" />
										<p className="mt-3 font-semibold">{f.title}</p>
										<p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
									</div>
								</Reveal>
								);
							})}
						</div>
						<Reveal delay={150}>
							<div className="mt-10 overflow-hidden rounded-2xl border bg-background shadow-lg shadow-black/5">
								<Image
									src="/screenshots/stock-card.jpg"
									alt={L.stockCardAlt}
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
							<p className="text-sm font-semibold text-emerald-400">{L.engineering}</p>
							<h2 className="mt-2 text-3xl font-semibold tracking-tight text-balance">{L.engineeringTitle}</h2>
							<ul className="mt-8 space-y-5 text-zinc-300">
								{L.points.map((x, i) => {
									const Icon = POINT_ICONS[i];
									return (
									<li key={i} className="flex gap-4">
										<Icon className="mt-0.5 size-5 shrink-0 text-emerald-400" />
										<span>
											<span className="block font-medium text-zinc-50">{x.t}</span>
											<span className="text-sm">{x.d}</span>
										</span>
									</li>
									);
								})}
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

				{/* ───── Gudangku Copilot ───── */}
				<section id="copilot" className="scroll-mt-16 border-b">
					<div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
						<Reveal>
							<p className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-600/15 ring-inset">
								<Sparkles className="size-3.5" /> {L.copilotKicker}
							</p>
							<h2 className="mt-4 text-3xl font-semibold tracking-tight text-balance">{L.copilotTitle}</h2>
							<p className="mt-3 text-muted-foreground">{L.copilotText}</p>
							<ul className="mt-8 space-y-5">
								{L.copilotPoints.map((x, i) => {
									const Icon = COPILOT_ICONS[i];
									return (
										<li key={x.t} className="flex gap-4">
											<span className="grid size-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-700">
												<Icon className="size-4.5" />
											</span>
											<span>
												<span className="block font-medium">{x.t}</span>
												<span className="text-sm text-muted-foreground">{x.d}</span>
											</span>
										</li>
									);
								})}
							</ul>
							<div className="mt-8 flex flex-wrap items-center gap-3">
								<a
									href={copilotHref("/", { locale })}
									target="_blank"
									rel="noreferrer"
									className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
								>
									<Sparkles className="size-4" /> {L.copilotCta} <ArrowRight className="size-4" />
								</a>
								<span className="text-xs text-muted-foreground">Next.js · LangGraph · Gemini</span>
							</div>
						</Reveal>
						<Reveal delay={150}>
							{/* A static preview of a Copilot answer */}
							<div aria-hidden className="rounded-2xl border bg-muted/40 p-5 shadow-sm">
								<div className="flex justify-end">
									<p className="max-w-[85%] rounded-2xl rounded-br-md bg-emerald-600 px-4 py-2.5 text-sm text-white">{L.copilotChatQ}</p>
								</div>
								<span className="mt-4 inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs text-muted-foreground">
									<Check className="size-3 text-emerald-600" /> {L.copilotChatTool} <span className="opacity-60">412ms</span>
								</span>
								<p className="mt-2 rounded-2xl rounded-bl-md border bg-background px-4 py-3 text-sm">{L.copilotChatA}</p>
								<div className="mt-4 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
									{["START", "agent", "tools", "agent", "END"].map((n, i) => (
										<span key={i} className="flex items-center gap-1.5">
											{i > 0 && <ArrowRight className="size-3 opacity-50" />}
											<span className="rounded-md border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-emerald-800">{n}</span>
										</span>
									))}
								</div>
							</div>
						</Reveal>
					</div>
				</section>

				{/* ───── demo / role picker ───── */}
				<section id="demo" className="relative scroll-mt-16 overflow-hidden">
					<div className="pointer-events-none absolute inset-x-0 bottom-0 h-96 bg-[radial-gradient(ellipse_at_bottom,var(--color-emerald-100),transparent_65%)]" />
					<div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6">
						<Reveal>
							<p className="text-sm font-semibold text-emerald-700">{L.tryIt}</p>
							<h2 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-balance">{L.tryTitle}</h2>
							<p className="mt-3 max-w-2xl text-muted-foreground">
								{L.tryText}
							</p>
						</Reveal>
						<div className="mt-10 grid gap-4 md:grid-cols-3">
							{demoUsers.map((u, i) => {
								const Icon = ROLE_ICONS[u.role];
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
														<Icon className="size-5" />
													</span>
													{isCurrent && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">{L.current}</span>}
												</div>
												<p className="mt-5 text-lg font-semibold">
													{L.enterAs} {t.roles[u.role]}
												</p>
												<p className="text-sm text-muted-foreground">
													{u.name} · {t.roleTitles[u.role]}
												</p>
												<p className="mt-5 text-xs font-medium tracking-wide text-muted-foreground uppercase">{L.tryThis}</p>
												<ul className="mt-2 flex-1 space-y-1.5 text-sm">
													{L.roleTry[u.role].map((c) => (
														<li key={c} className="flex gap-2">
															<span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald-500" />
															{c}
														</li>
													))}
												</ul>
												<span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
													{L.openTheApp} <ArrowRight className="size-4 transition group-hover:translate-x-1" />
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
						{L.builtBy}{" "}
						<a href={PORTFOLIO} target="_blank" rel="noreferrer" className="font-medium text-foreground hover:underline">
							Mochamad Yuda Trinurais
						</a>{" "}
						{L.footerNote}
					</p>
					<div className="flex gap-4">
						<a href={GITHUB} target="_blank" rel="noreferrer" className="hover:text-foreground">
							{L.sourceCode}
						</a>
						<a href={PORTFOLIO} target="_blank" rel="noreferrer" className="hover:text-foreground">
							{L.portfolio}
						</a>
					</div>
				</div>
			</footer>
		</div>
	);
}
