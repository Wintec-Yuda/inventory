import {
	ArrowLeftRight,
	Boxes,
	ClipboardCheck,
	History,
	LayoutDashboard,
	Package,
	Tags,
	Truck,
	Warehouse,
} from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Role } from "@/server/db/schema";

export type NavItem = {
	href: string;
	label: keyof Dictionary["nav"];
	icon: typeof Boxes;
	roles?: Role[];
	badge?: "pending";
};

export const NAV: { title?: keyof Dictionary["nav"]; items: NavItem[] }[] = [
	{
		items: [
			{ href: "/dashboard", label: "dashboard", icon: LayoutDashboard },
			{ href: "/products", label: "products", icon: Package },
			{ href: "/transactions", label: "transactions", icon: ArrowLeftRight },
			{ href: "/approvals", label: "approvals", icon: ClipboardCheck, roles: ["manager", "admin"], badge: "pending" },
		],
	},
	{
		title: "masterData",
		items: [
			{ href: "/master/categories", label: "categories", icon: Tags, roles: ["admin"] },
			{ href: "/master/suppliers", label: "suppliers", icon: Truck, roles: ["admin"] },
			{ href: "/master/warehouses", label: "warehouses", icon: Warehouse, roles: ["admin"] },
		],
	},
	{
		title: "compliance",
		items: [{ href: "/audit", label: "audit", icon: History, roles: ["manager", "admin"] }],
	},
];
