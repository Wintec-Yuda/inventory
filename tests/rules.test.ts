import { describe, expect, it } from "vitest";
import { toCSV } from "@/lib/csv";
import { APPROVAL_QTY_THRESHOLD, can, requiresApproval } from "@/lib/rules";

describe("approval rules", () => {
	it("stock-outs need approval only above the threshold", () => {
		expect(requiresApproval("out", APPROVAL_QTY_THRESHOLD)).toBe(false);
		expect(requiresApproval("out", APPROVAL_QTY_THRESHOLD + 1)).toBe(true);
	});

	it("every stock count needs approval; receipts and transfers never do", () => {
		expect(requiresApproval("opname", 0)).toBe(true);
		expect(requiresApproval("in", 10_000)).toBe(false);
		expect(requiresApproval("transfer", 10_000)).toBe(false);
	});

	it("roles", () => {
		expect(can.approve("staff")).toBe(false);
		expect(can.approve("manager")).toBe(true);
		expect(can.manageMasterData("manager")).toBe(false);
		expect(can.manageMasterData("admin")).toBe(true);
		expect(can.viewAudit("staff")).toBe(false);
	});
});

describe("CSV export", () => {
	it("quotes commas, quotes and newlines", () => {
		expect(toCSV(["a"], [['x,"y"\nz']])).toBe('﻿a\r\n"x,""y""\nz"');
	});

	it("neutralises spreadsheet formulas but keeps negative numbers", () => {
		expect(toCSV(["a"], [["=HYPERLINK(1)"], ["-5"]])).toBe("﻿a\r\n'=HYPERLINK(1)\r\n-5");
	});
});
