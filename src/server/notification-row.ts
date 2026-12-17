// No "server-only" and relative imports only: the seed script imports this outside Next.js.
import { en, type NotificationData } from "../i18n/dictionaries/en";

export type NotificationInput = { type: string; data: NotificationData; link?: string };

/**
 * Notifications store structured `data` so each reader sees them in their own language;
 * the English title/body are kept as a fallback (and for anything reading the table directly).
 */
export function notificationRow(n: NotificationInput) {
	const text = en.notification(n.type, n.data);
	return { type: n.type, data: n.data, link: n.link, title: text?.title ?? n.type, body: text?.body };
}
