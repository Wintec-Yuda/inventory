import type { Field } from "@/components/app/master-form";
import type { Dictionary } from "@/i18n/dictionaries";

export const productFields = (t: Dictionary, categories: { id: string; name: string }[]): Field[] => {
	const F = t.productForm;
	return [
		{ name: "name", label: F.name, required: true, className: "sm:col-span-2" },
		{ name: "sku", label: F.sku, required: true, placeholder: "ATK-011", hint: F.skuHint },
		{ name: "barcode", label: F.barcode, inputMode: "numeric" },
		{ name: "categoryId", label: F.category, type: "select", required: true, options: categories.map((c) => ({ value: c.id, label: c.name })) },
		{ name: "unit", label: F.unit, required: true, placeholder: F.unitPlaceholder },
		{ name: "defaultCost", label: F.defaultCost, type: "number", required: true, inputMode: "numeric", hint: F.defaultCostHint },
		{ name: "minStock", label: F.minStock, type: "number", required: true, inputMode: "numeric", hint: F.minStockHint },
	];
};
