import { agentRoute, intParam } from "@/server/agent/auth";
import { stock } from "@/server/agent/queries";

export const dynamic = "force-dynamic";

/** ?q=&warehouse=KDR&category=&belowMin=1&limit=20 */
export const GET = agentRoute((_req, p) =>
	stock({
		q: p.get("q")?.trim() || undefined,
		warehouse: p.get("warehouse")?.trim().toUpperCase() || undefined,
		category: p.get("category")?.trim() || undefined,
		belowMin: p.get("belowMin") === "1" || p.get("belowMin") === "true",
		limit: intParam(p, "limit", 20, 1, 50),
	}),
);
