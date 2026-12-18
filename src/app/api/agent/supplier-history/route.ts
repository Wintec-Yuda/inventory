import { AgentInputError, agentRoute } from "@/server/agent/auth";
import { supplierHistory } from "@/server/agent/queries";

export const dynamic = "force-dynamic";

/** ?skus=ELC-001,ELC-002 (max 50): last supplier and unit cost per product. */
export const GET = agentRoute((_req, p) => {
	const skus = [...new Set((p.get("skus") ?? "").split(",").map((s) => s.trim().toUpperCase()).filter(Boolean))];
	if (!skus.length || skus.length > 50) throw new AgentInputError("skus must list 1 to 50 SKUs");
	return supplierHistory(skus);
});
