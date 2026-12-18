import type { Locale } from "@/i18n/config";
import type { Role } from "@/server/db/schema";

/** Gudangku Copilot, the AI agent app that works on this data through /api/agent. */
export const COPILOT_URL = (process.env.NEXT_PUBLIC_COPILOT_URL || "https://y-inventory-copilot.vercel.app").replace(/\/$/, "");

/**
 * A link into Copilot that keeps the visitor's demo role and language, and can pre-fill a question.
 * Copilot only fills the message box with `q`; nothing is sent until the user presses send.
 */
export function copilotHref(path: string, { role, locale, q }: { role?: Role; locale?: Locale; q?: string } = {}) {
	const params = new URLSearchParams();
	if (role) params.set("as", role);
	if (locale) params.set("lang", locale);
	if (q) params.set("q", q);
	const qs = params.toString();
	return `${COPILOT_URL}${path}${qs ? `?${qs}` : ""}`;
}
