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
import type { Role } from "@/server/db/schema";

export type NavItem = {
	href: string;
	label: string;
	icon: typeof Boxes;
	roles?: Role[];
	badge?: "pending";
};

export const NAV: { title?: string; items: NavItem[] }[] = [
	{
		items: [
			{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
			{ href: "/products", label: "Products", icon: Package },
			{ href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
			{ href: "/approvals", label: "Approvals", icon: ClipboardCheck, roles: ["manager", "admin"], badge: "pending" },
		],
	},
	{
		title: "Master data",
		items: [
			{ href: "/master/categories", label: "Categories", icon: Tags, roles: ["admin"] },
			{ href: "/master/suppliers", label: "Suppliers", icon: Truck, roles: ["admin"] },
			{ href: "/master/warehouses", label: "Warehouses", icon: Warehouse, roles: ["admin"] },
		],
	},
	{
		title: "Compliance",
		items: [{ href: "/audit", label: "Audit log", icon: History, roles: ["manager", "admin"] }],
	},
];
