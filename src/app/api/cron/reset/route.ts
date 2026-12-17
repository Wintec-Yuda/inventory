import { timingSafeEqual } from "node:crypto";
import { db } from "@/server/db";
import { resetDemo } from "@/server/seed/reset";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request) {
	const secret = process.env.CRON_SECRET;
	if (!secret) return false;
	const given = Buffer.from(req.headers.get("authorization") ?? "");
	const expected = Buffer.from(`Bearer ${secret}`);
	return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Called nightly by Vercel Cron (see vercel.json): wipes the demo and seeds it again. */
export async function GET(req: Request) {
	if (!authorized(req)) return new Response("Unauthorized", { status: 401 });
	const result = await resetDemo(db, new Date());
	return Response.json({ ok: true, ...result });
}
