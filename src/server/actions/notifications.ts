"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "../auth";
import { db } from "../db";
import { notifications } from "../db/schema";

export async function markNotificationRead(id: string) {
	const user = await requireUser();
	await db
		.update(notifications)
		.set({ readAt: new Date() })
		.where(and(eq(notifications.id, id), eq(notifications.userId, user.id), isNull(notifications.readAt)));
	revalidatePath("/", "layout");
}

export async function markAllNotificationsRead() {
	const user = await requireUser();
	await db
		.update(notifications)
		.set({ readAt: new Date() })
		.where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
	revalidatePath("/", "layout");
}
