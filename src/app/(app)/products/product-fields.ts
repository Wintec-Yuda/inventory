import type { Field } from "@/components/app/master-form";

export const productFields = (categories: { id: string; name: string }[]): Field[] => [
	{ name: "name", label: "Product name", required: true, className: "sm:col-span-2" },
	{ name: "sku", label: "SKU", required: true, placeholder: "e.g. ATK-011", hint: "Unique. Letters, digits and dashes." },
	{ name: "barcode", label: "Barcode", inputMode: "numeric" },
	{ name: "categoryId", label: "Category", type: "select", required: true, options: categories.map((c) => ({ value: c.id, label: c.name })) },
	{ name: "unit", label: "Unit", required: true, placeholder: "pcs, box, rim, kg…" },
	{ name: "defaultCost", label: "Default cost (Rp)", type: "number", required: true, inputMode: "numeric", hint: "Used when a receipt has no unit cost." },
	{ name: "minStock", label: "Minimum stock", type: "number", required: true, inputMode: "numeric", hint: "Low-stock alert below this total." },
];
