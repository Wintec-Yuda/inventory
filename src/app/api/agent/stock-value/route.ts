import { agentRoute } from "@/server/agent/auth";
import { stockValue } from "@/server/agent/queries";

export const dynamic = "force-dynamic";

/** ?groupBy=warehouse|category */
export const GET = agentRoute((_req, p) => stockValue(p.get("groupBy") === "category" ? "category" : "warehouse"));
