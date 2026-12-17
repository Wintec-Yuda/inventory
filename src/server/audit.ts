import "server-only";
import { inArray } from "drizzle-orm";
import type { Db } from "./db";
import { auditLogs, notifications, users, type Role } from "./db/schema";
import { notificationRow, type NotificationInput } from "./notification-row";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Executor = Db | Tx;

export async function audit(
	db: Executor,
	entry: { actorId: string; action: string; entity: string; entityId?: string | null; changes?: unknown },
) {
	await db.insert(auditLogs).values({ ...entry, changes: entry.changes ?? null });
}

export async function notifyRoles(db: Executor, roles: Role[], n: NotificationInput, exceptUserId?: string) {
	const targets = await db.select({ id: users.id }).from(users).where(inArray(users.role, roles));
	const row = notificationRow(n);
	const rows = targets.filter((u) => u.id !== exceptUserId).map((u) => ({ userId: u.id, ...row }));
	if (rows.length) await db.insert(notifications).values(rows);
}

export async function notifyUser(db: Executor, userId: string, n: NotificationInput) {
	await db.insert(notifications).values({ userId, ...notificationRow(n) });
}

export type { Executor, Tx };
