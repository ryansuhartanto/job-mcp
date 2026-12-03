import type { Board, Capabilities } from "@job-mcp/core";
import { describe, expect, it } from "vite-plus/test";
import * as z from "zod";

import { getInput, searchInput } from "@/tools";

function board(
	id: Board["id"],
	capabilities: Capabilities,
	createdAt?: Board["createdAt"],
): Board {
	return {
		id,
		label: id,
		...(createdAt ? { createdAt } : {}),
		capabilities,
		search: () => Promise.reject(new Error("unused")),
		get: () => Promise.reject(new Error("unused")),
	};
}

const boards = [
	board("glints", {
		detail: true,
		location: false,
		workArrangement: true,
		paging: false,
		maxLimit: 50,
	}),
	board(
		"jobstreet",
		{
			detail: true,
			location: true,
			workArrangement: true,
			paging: true,
			maxLimit: 100,
		},
		"listed",
	),
	board("kalibrr", {
		detail: false,
		location: true,
		workArrangement: false,
		paging: true,
		maxLimit: 20,
	}),
];

function issues(result: z.ZodSafeParseResult<unknown>) {
	return result.success
		? []
		: result.error.issues.map(
				(issue) => `${issue.path.join(".")}: ${issue.message}`,
			);
}

describe("searchInput", () => {
	const schema = searchInput(boards);

	it("fills in page and limit", () => {
		expect(schema.parse({ board: "jobstreet", query: " frontend " })).toEqual({
			board: "jobstreet",
			query: "frontend",
			page: 1,
			limit: 20,
		});
	});

	it("rejects a board that is not enabled", () => {
		expect(schema.safeParse({ board: "dealls", query: "x" }).success).toBe(
			false,
		);
	});

	it("rejects parameters the chosen board does not support", () => {
		expect(
			issues(
				schema.safeParse({
					board: "glints",
					query: "x",
					location: "Jakarta",
					page: 2,
				}),
			),
		).toEqual([
			"location: glints does not support filtering by location",
			"page: glints does not support pages past the first",
		]);
		expect(
			issues(
				schema.safeParse({
					board: "kalibrr",
					query: "x",
					workArrangement: ["remote"],
				}),
			),
		).toEqual([
			"workArrangement: kalibrr does not support filtering by work arrangement",
		]);
	});

	it("caps the limit at the chosen board's maximum", () => {
		expect(
			issues(schema.safeParse({ board: "glints", query: "x", limit: 60 })),
		).toEqual(["limit: glints returns at most 50 jobs per call"]);
		expect(
			schema.safeParse({ board: "jobstreet", query: "x", limit: 60 }).success,
		).toBe(true);
	});

	it("describes each board's capabilities in the JSON Schema", () => {
		const json = z.toJSONSchema(schema, { io: "input" });
		const board = json.properties?.["board"];
		const description =
			typeof board === "object" ? board.description : undefined;

		expect(json.type).toBe("object");
		expect(description).toContain(
			"glints (glints): limit up to 50, supports workArrangement",
		);
		expect(description).toMatch(
			/kalibrr \(kalibrr\): limit up to 20, supports location, page(?:;|$)/,
		);
		expect(description).toContain(
			"jobstreet (jobstreet): limit up to 100, supports location, workArrangement, page, createdAt is when the ad went live, not when it was created",
		);
	});
});

describe("getInput", () => {
	it("offers only boards that return a full posting", () => {
		const schema = getInput(boards);

		expect(schema.safeParse({ board: "glints", id: "1" }).success).toBe(true);
		expect(schema.safeParse({ board: "kalibrr", id: "1" }).success).toBe(false);
	});
});
