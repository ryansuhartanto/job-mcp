import { describe, expect, it } from "vite-plus/test";

import { cleanText, formatSalary, salaryPeriod, titleMatches } from "@/shared";

describe("titleMatches", () => {
	it("needs every query word in the title, ignoring case, spaces and punctuation", () => {
		expect(titleMatches("Front-End Developer", "frontend")).toBe(true);
		expect(titleMatches("Senior React Developer", "react developer")).toBe(
			true,
		);
		expect(titleMatches("Backend Engineer Python", "frontend")).toBe(false);
		expect(titleMatches("React Engineer", "react developer")).toBe(false);
	});
});

describe("salaryPeriod", () => {
	it("maps board period names", () => {
		expect(salaryPeriod("MONTH")).toBe("month");
		expect(salaryPeriod("monthly")).toBe("month");
		expect(salaryPeriod("annually")).toBe("year");
		expect(salaryPeriod("fortnight")).toBeUndefined();
	});
});

describe("formatSalary", () => {
	it("formats a range, a single amount and open bounds", () => {
		expect(formatSalary(3_500_000, 5_000_000, "IDR", "month")).toBe(
			"IDR 3,500,000–5,000,000 / month",
		);
		expect(formatSalary(5_000_000, 5_000_000, "IDR", undefined)).toBe(
			"IDR 5,000,000",
		);
		expect(formatSalary(5_000_000, undefined, undefined, undefined)).toBe(
			"from 5,000,000",
		);
		expect(formatSalary(undefined, 5_000_000, undefined, "hour")).toBe(
			"up to 5,000,000 / hour",
		);
	});
});

describe("cleanText", () => {
	it("removes zero-width spaces, word joiners and BOMs, then trims", () => {
		expect(cleanText("PT. SOLUSI EKSPLORASI REMBULAN UTAMA\u200B")).toBe(
			"PT. SOLUSI EKSPLORASI REMBULAN UTAMA",
		);
		expect(cleanText("\uFEFF PT A\u2060B ")).toBe("PT AB");
		expect(cleanText("\u200B")).toBeUndefined();
	});
});
