"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "../db";
import { users } from "../db/schema";
import { SESSION_COOKIE } from "../auth";

export async function signInAs(userId: string, redirectTo = "/dashboard") {
	const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
	if (!user) throw new Error("Unknown demo user");
	(await cookies()).set(SESSION_COOKIE, user.id, {
		httpOnly: true,
		sameSite: "lax",
		secure: process.env.NODE_ENV === "production",
		path: "/",
		maxAge: 60 * 60 * 24 * 7,
	});
	redirect(redirectTo.startsWith("/") && !redirectTo.startsWith("//") ? redirectTo : "/dashboard");
}

export async function signOut() {
	(await cookies()).delete(SESSION_COOKIE);
	redirect("/login");
}
