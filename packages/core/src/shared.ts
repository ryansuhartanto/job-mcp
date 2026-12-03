import { replace as stripInvisible } from "char-out";

import type { SalaryPeriod } from "@/schema";

const compact = (text: string) =>
	text.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, "");

/**
 * True when every word of the query appears in the title, ignoring case,
 * spaces and punctuation ("frontend" matches "Front-End Developer").
 * @param title The job title.
 * @param query The search term.
 * @returns Whether the title matches.
 */
// shortcut: plain substring match, misses synonyms such as "web developer" for "frontend"; upgrade to a synonym table once results show misses
export function titleMatches(title: string, query: string): boolean {
	const haystack = compact(title);
	return query
		.split(/\s+/)
		.map((word) => compact(word))
		.filter(Boolean)
		.every((word) => haystack.includes(word));
}

const PERIODS = new Map<string, SalaryPeriod>([
	["hour", "hour"],
	["hourly", "hour"],
	["day", "day"],
	["daily", "day"],
	["week", "week"],
	["weekly", "week"],
	["month", "month"],
	["monthly", "month"],
	["year", "year"],
	["yearly", "year"],
	["annual", "year"],
	["annually", "year"],
]);

export function salaryPeriod(
	value: string | null | undefined,
): SalaryPeriod | undefined {
	return value ? PERIODS.get(value.trim().toLowerCase()) : undefined;
}

export function formatSalary(
	min: number | undefined,
	max: number | undefined,
	currency: string | undefined,
	period: SalaryPeriod | undefined,
): string {
	const format = (value: number) => new Intl.NumberFormat("en").format(value);
	const amount =
		min !== undefined && max !== undefined && min !== max
			? `${format(min)}–${format(max)}`
			: min === undefined
				? `up to ${format(max ?? 0)}`
				: max === undefined
					? `from ${format(min)}`
					: format(min);
	return `${currency ? `${currency} ` : ""}${amount}${period ? ` / ${period}` : ""}`;
}

/**
 * Keeps only a positive amount; boards send 0 or null for an unpublished bound.
 * @param value The amount as the board sends it.
 * @returns The amount, or `undefined` when unpublished.
 */
export function amount(value: number | null | undefined): number | undefined {
	return value !== null && value !== undefined && value > 0 ? value : undefined;
}

/**
 * Trims `value`, treating an empty or whitespace-only string as missing.
 * @param value Text from a board or the environment.
 * @returns The trimmed text, or `undefined` when nothing is left.
 */
export function nonBlank(value: string | null | undefined): string | undefined {
	const text = value?.trim();
	return text === undefined || text === "" ? undefined : text;
}

/**
 * Like {@link nonBlank}, after removing the invisible characters some advertisers paste into names.
 * @param value Text from a board.
 * @returns The cleaned text, or `undefined` when nothing is left.
 */
export function cleanText(
	value: string | null | undefined,
): string | undefined {
	return nonBlank(
		value === null || value === undefined ? value : stripInvisible(value),
	);
}
