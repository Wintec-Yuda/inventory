import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { users, type Role } from "./db/schema";

/**
 * Demo auth: the cookie holds the id of one of the three demo users.
 * There are no passwords on purpose — anyone can try any role.
 */
export const SESSION_COOKIE = "demo_user";

export type CurrentUser = typeof users.$inferSelect;

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
	const id = (await cookies()).get(SESSION_COOKIE)?.value;
	if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null;
	const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
	return user ?? null;
});

export async function requireUser() {
	const user = await getCurrentUser();
	if (!user) redirect("/#demo");
	return user;
}

/** Use in pages and server actions that only some roles may use. */
export async function requireRole(...roles: Role[]) {
	const user = await requireUser();
	if (!roles.includes(user.role)) throw new ForbiddenError();
	return user;
}

export class ForbiddenError extends Error {
	constructor() {
		super("You don't have permission to do that.");
	}
}
