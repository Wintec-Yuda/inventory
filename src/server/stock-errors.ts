/** Turns errors raised by post_transaction() into messages a user can act on. */
import { en, type Dictionary } from "@/i18n/dictionaries/en";

export type StockError = { code: string; detail?: Record<string, string> };

export function parseStockError(err: unknown): StockError | null {
	// drizzle wraps driver errors; the postgres error is on .cause
	for (let e: unknown = err, i = 0; e && i < 4; e = (e as { cause?: unknown }).cause, i++) {
		const pg = e as { code?: string; message?: string; detail?: string };
		if (pg.code === "P0001" || pg.code === "P0002") {
			const detail = Object.fromEntries(
				(pg.detail ?? "")
					.split(" ")
					.filter(Boolean)
					.map((kv) => kv.split("=") as [string, string]),
			);
			return { code: pg.message ?? "UNKNOWN", detail };
		}
	}
	return null;
}

export function describeStockError(e: StockError, productName = (id: string) => id, t: Dictionary = en) {
	const E = t.errors;
	const product = e.detail?.product ? productName(e.detail.product) : E.aProduct;
	switch (e.code) {
		case "INSUFFICIENT_STOCK":
			return E.insufficient(product, e.detail?.available ?? "0", e.detail?.requested ?? "?");
		case "INVALID_QUANTITY":
			return E.invalidQty(product);
		case "COUNT_MISSING":
			return E.countMissing(product);
		case "TRANSACTION_NOT_POSTABLE":
			return E.alreadyProcessed;
		case "TRANSACTION_NOT_FOUND":
			return E.notFound;
		default:
			return E.notPosted;
	}
}
