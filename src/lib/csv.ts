/** Minimal RFC 4180 CSV writer (with a BOM so Excel opens UTF-8 correctly). */
export function toCSV(headers: string[], rows: (string | number | null | undefined)[][]) {
	const cell = (v: string | number | null | undefined) => {
		const s = v == null ? "" : String(v);
		// Guard against spreadsheet formula injection.
		const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
		return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
	};
	return "﻿" + [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export function csvResponse(filename: string, body: string) {
	return new Response(body, {
		headers: {
			"Content-Type": "text/csv; charset=utf-8",
			"Content-Disposition": `attachment; filename="${filename}"`,
			"Cache-Control": "no-store",
		},
	});
}
