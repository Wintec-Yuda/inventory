import { count, desc, eq, like } from "drizzle-orm";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { getI18n, pageTitle } from "@/i18n/server";
import { can } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { auditLogs, users } from "@/server/db/schema";
import { redirect } from "next/navigation";

export const generateMetadata = pageTitle((t) => t.nav.audit);

const ENTITIES = ["transaction", "product", "category", "supplier", "warehouse"] as const;
type Entity = (typeof ENTITIES)[number];
const PAGE_SIZE = 30;

const ACTION_TONE: Record<string, string> = {
	created: "bg-emerald-50 text-emerald-700",
	updated: "bg-sky-50 text-sky-700",
	approved: "bg-sky-50 text-sky-700",
	rejected: "bg-red-50 text-red-700",
	deleted: "bg-red-50 text-red-700",
	archived: "bg-zinc-100 text-zinc-700",
	restored: "bg-emerald-50 text-emerald-700",
};

function Changes({ value }: { value: unknown }) {
	if (!value || typeof value !== "object") return <span className="text-muted-foreground">—</span>;
	const entries = Object.entries(value as Record<string, unknown>).filter(([k]) => !["id", "createdAt", "updatedAt"].includes(k));
	return (
		<dl className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
			{entries.slice(0, 6).map(([k, v]) => (
				<div key={k} className="flex gap-1">
					<dt className="text-muted-foreground">{k}:</dt>
					<dd className="max-w-64 truncate font-mono">
						{Array.isArray(v) && v.length === 2 ? (
							<>
								<span className="text-red-600 line-through decoration-red-300">{String(v[0] ?? "∅")}</span> → <span className="text-emerald-700">{String(v[1] ?? "∅")}</span>
							</>
						) : (
							String(typeof v === "object" ? JSON.stringify(v) : v)
						)}
					</dd>
				</div>
			))}
		</dl>
	);
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ entity?: string; page?: string }> }) {
	const [user, sp] = await Promise.all([requireUser(), searchParams]);
	if (!can.viewAudit(user.role)) redirect("/dashboard");
	const entity = ENTITIES.includes(sp.entity as Entity) ? (sp.entity as Entity) : undefined;
	const { t, f } = await getI18n();
	const A = t.audit;
	const page = Math.max(1, Number(sp.page) || 1);
	const where = entity ? like(auditLogs.action, `${entity}.%`) : undefined;

	const [rows, [{ n }]] = await Promise.all([
		db
			.select({
				id: auditLogs.id,
				action: auditLogs.action,
				entity: auditLogs.entity,
				entityId: auditLogs.entityId,
				changes: auditLogs.changes,
				createdAt: auditLogs.createdAt,
				actor: users.name,
				role: users.role,
			})
			.from(auditLogs)
			.leftJoin(users, eq(users.id, auditLogs.actorId))
			.where(where)
			.orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
			.limit(PAGE_SIZE)
			.offset((page - 1) * PAGE_SIZE),
		db.select({ n: count() }).from(auditLogs).where(where),
	]);
	const pages = Math.max(1, Math.ceil(n / PAGE_SIZE));
	const href = (patch: { entity?: string; page?: number }) => {
		const q = new URLSearchParams();
		const e = "entity" in patch ? patch.entity : entity;
		if (e) q.set("entity", e);
		if (patch.page && patch.page > 1) q.set("page", String(patch.page));
		return `?${q}`;
	};
	const linkFor = (r: (typeof rows)[number]) =>
		!r.entityId
			? null
			: r.entity === "transaction"
				? `/transactions/${r.entityId}`
				: r.entity === "product"
					? `/products/${r.entityId}`
					: null;

	return (
		<>
			<PageHeader title={A.title} description={A.subtitle} />
			<nav className="mb-4 flex flex-wrap gap-1 text-sm">
				{[undefined, ...ENTITIES].map((e) => (
					<Link
						key={e ?? "all"}
						href={href({ entity: e, page: 1 })}
						className={cn("rounded-full border px-3 py-1", entity === e ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-muted")}
					>
						{A.filters[e ?? "all"]}
					</Link>
				))}
			</nav>
			<div className="rounded-2xl border bg-background">
				<div className="overflow-x-auto">
					<table className="w-full text-sm">
						<thead>
							<tr className="border-b text-left text-xs text-muted-foreground">
								<th className="px-4 py-2.5 font-medium">{A.colWhen}</th>
								<th className="px-4 py-2.5 font-medium">{A.colWho}</th>
								<th className="px-4 py-2.5 font-medium">{A.colAction}</th>
								<th className="px-4 py-2.5 font-medium">{A.colDetails}</th>
							</tr>
						</thead>
						<tbody>
							{rows.map((r) => {
								const [ent, verb] = r.action.split(".");
								const link = linkFor(r);
								return (
									<tr key={r.id} className="border-b align-top last:border-0">
										<td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{f.dateTime(r.createdAt)}</td>
										<td className="px-4 py-2.5 whitespace-nowrap">
											{r.actor ?? A.system}
											{r.role && <span className="block text-xs text-muted-foreground">{t.roles[r.role]}</span>}
										</td>
										<td className="px-4 py-2.5 whitespace-nowrap">
											<span className={cn("rounded-md px-1.5 py-0.5 text-xs font-medium", ACTION_TONE[verb] ?? "bg-muted")}>
												{A.entities[ent] ?? ent} {A.verbs[verb] ?? verb}
											</span>
											{link && (
												<Link href={link} className="ml-2 text-xs text-emerald-700 hover:underline">
													{t.common.open}
												</Link>
											)}
										</td>
										<td className="px-4 py-2.5">
											<Changes value={r.changes} />
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
				<div className="flex items-center justify-between border-t px-4 py-2.5">
					<span className="text-xs text-muted-foreground">
						{A.entries(f.number(n), page, pages)}
					</span>
					<div className="flex gap-1">
						<Link href={href({ page: page - 1 })} aria-label={t.common.prevPage} className={cn("grid size-8 place-items-center rounded-md border hover:bg-muted", page <= 1 && "pointer-events-none opacity-40")}>
							<ChevronLeft className="size-4" />
						</Link>
						<Link href={href({ page: page + 1 })} aria-label={t.common.nextPage} className={cn("grid size-8 place-items-center rounded-md border hover:bg-muted", page >= pages && "pointer-events-none opacity-40")}>
							<ChevronRight className="size-4" />
						</Link>
					</div>
				</div>
			</div>
		</>
	);
}
