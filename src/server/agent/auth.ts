import "server-only";
import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { users } from "../db/schema";

/**
 * Gudangku Copilot calls /api/agent/* with a shared secret. The app's own pages never use these
 * routes. Reads need only the token; writes also name the demo user the copilot is acting for.
 */
export function agentAuthorized(req: Request) {
	const secret = process.env.COPILOT_API_TOKEN;
	if (!secret) return false;
	const given = Buffer.from(req.headers.get("authorization") ?? "");
	const expected = Buffer.from(`Bearer ${secret}`);
	return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function actingUser(req: Request) {
	const id = req.headers.get("x-acting-user") ?? "";
	if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
	const [user] = await db.select({ id: users.id, name: users.name, role: users.role }).from(users).where(eq(users.id, id)).limit(1);
	return user ?? null;
}

export const unauthorized = () => Response.json({ error: "unauthorized" }, { status: 401 });
export const badRequest = (error: string) => Response.json({ error }, { status: 400 });

/** Wraps a read endpoint: checks the token and turns thrown errors into JSON. */
export function agentRoute(handler: (req: Request, params: URLSearchParams) => Promise<unknown>) {
	return async (req: Request) => {
		if (!agentAuthorized(req)) return unauthorized();
		try {
			return Response.json(await handler(req, new URL(req.url).searchParams));
		} catch (err) {
			if (err instanceof AgentInputError) return badRequest(err.message);
			throw err;
		}
	};
}

export class AgentInputError extends Error {}

export function intParam(params: URLSearchParams, name: string, def: number, min: number, max: number) {
	const raw = params.get(name);
	if (raw == null || raw === "") return def;
	const n = Number(raw);
	if (!Number.isInteger(n) || n < min || n > max) throw new AgentInputError(`${name} must be an integer between ${min} and ${max}`);
	return n;
}
