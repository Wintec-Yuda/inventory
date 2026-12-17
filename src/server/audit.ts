import "server-only";
import { inArray } from "drizzle-orm";
import type { Db } from "./db";
import { auditLogs, notifications, users, type Role } from "./db/schema";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Executor = Db | Tx;

export async function audit(
	db: Executor,
	entry: { actorId: string; action: string; entity: string; entityId?: string | null; changes?: unknown },
) {
	await db.insert(auditLogs).values({ ...entry, changes: entry.changes ?? null });
}

export async function notifyRoles(
	db: Executor,
	roles: Role[],
	n: { type: string; title: string; body?: string; link?: string },
	exceptUserId?: string,
) {
	const targets = await db.select({ id: users.id }).from(users).where(inArray(users.role, roles));
	const rows = targets.filter((u) => u.id !== exceptUserId).map((u) => ({ userId: u.id, ...n }));
	if (rows.length) await db.insert(notifications).values(rows);
}

export async function notifyUser(db: Executor, userId: string, n: { type: string; title: string; body?: string; link?: string }) {
	await db.insert(notifications).values({ userId, ...n });
}

export type { Executor, Tx };
