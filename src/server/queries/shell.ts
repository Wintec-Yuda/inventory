import "server-only";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { notifications, transactions, users } from "../db/schema";

export async function getShellData(userId: string) {
	const [demoUsers, [pending], latest, [unread]] = await Promise.all([
		db.select().from(users).orderBy(users.createdAt, users.email),
		db.select({ n: count() }).from(transactions).where(eq(transactions.status, "pending")),
		db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(8),
		db
			.select({ n: count() })
			.from(notifications)
			.where(and(eq(notifications.userId, userId), isNull(notifications.readAt))),
	]);
	return { demoUsers, pendingCount: pending.n, notifications: latest, unreadCount: unread.n };
}
