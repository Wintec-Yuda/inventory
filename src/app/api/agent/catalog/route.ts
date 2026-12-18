import { agentRoute } from "@/server/agent/auth";
import { catalog } from "@/server/agent/queries";

export const dynamic = "force-dynamic";

/** Warehouses (by code), suppliers and categories. */
export const GET = agentRoute(() => catalog());
