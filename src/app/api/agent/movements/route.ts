import { agentRoute, intParam } from "@/server/agent/auth";
import { movements } from "@/server/agent/queries";

export const dynamic = "force-dynamic";

/** ?type=out|in&days=30&warehouse=KDR&limit=10 */
export const GET = agentRoute((_req, p) =>
	movements({
		type: p.get("type") === "in" ? "in" : "out",
		days: intParam(p, "days", 30, 1, 365),
		warehouse: p.get("warehouse")?.trim().toUpperCase() || undefined,
		limit: intParam(p, "limit", 10, 1, 50),
	}),
);
