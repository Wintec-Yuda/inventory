/** Turns errors raised by post_transaction() into messages a user can act on. */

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

export function describeStockError(e: StockError, productName = (id: string) => id) {
	const product = e.detail?.product ? productName(e.detail.product) : "a product";
	switch (e.code) {
		case "INSUFFICIENT_STOCK":
			return `Not enough stock for ${product}: ${e.detail?.available ?? 0} available, ${e.detail?.requested} requested.`;
		case "INVALID_QUANTITY":
			return `Quantity for ${product} must be greater than zero.`;
		case "COUNT_MISSING":
			return `Enter a counted quantity for ${product}.`;
		case "TRANSACTION_NOT_POSTABLE":
			return "This transaction has already been processed.";
		case "TRANSACTION_NOT_FOUND":
			return "Transaction not found.";
		default:
			return "The transaction could not be posted.";
	}
}
