import { type Board, WorkArrangementSchema } from "@job-mcp/core";
import * as z from "zod";

type BoardIds = [string, ...string[]];

function ids(boards: readonly Board[]): BoardIds {
	const list = boards.map((board) => board.id);
	if (list.length === 0) throw new Error("No board is enabled");
	return list as BoardIds;
}

const CREATED_AT = {
	created: "createdAt is when the posting was created",
	listed: "createdAt is when the ad went live, not when it was created",
} as const satisfies Record<NonNullable<Board["createdAt"]>, string>;

function describeCapabilities(board: Board) {
	const { location, workArrangement, paging, maxLimit } = board.capabilities;
	const filters = [
		location && "location",
		workArrangement && "workArrangement",
		paging && "page",
	].filter(Boolean);
	return [
		`${board.id} (${board.label}): limit up to ${maxLimit}`,
		filters.length > 0 ? `supports ${filters.join(", ")}` : "no filters",
		board.createdAt && CREATED_AT[board.createdAt],
	]
		.filter(Boolean)
		.join(", ");
}

/**
 * One input shape for every board; parameters a board does not support are
 * rejected against its capabilities rather than silently ignored.
 * @param boards The enabled boards.
 * @returns The search_jobs input schema.
 */
export function searchInput(boards: readonly Board[]) {
	const byId = new Map(
		boards.map((board) => [board.id as string, board.capabilities]),
	);
	const maxLimit = Math.max(
		...boards.map((board) => board.capabilities.maxLimit),
	);
	return z
		.object({
			board: z
				.enum(ids(boards))
				.describe(
					`Job board. ${boards.map((board) => describeCapabilities(board)).join("; ")}`,
				),
			query: z
				.string()
				.trim()
				.min(1)
				.describe("Search term, e.g. a job title or skill"),
			location: z
				.string()
				.trim()
				.min(1)
				.optional()
				.describe("City or region in Indonesia, e.g. Jakarta"),
			workArrangement: z
				.array(WorkArrangementSchema)
				.min(1)
				.optional()
				.describe("Keep only these arrangements"),
			page: z.int().min(1).default(1),
			limit: z
				.int()
				.min(1)
				.max(maxLimit)
				.default(20)
				.describe("Most jobs to return"),
		})
		.superRefine((input, context) => {
			const capabilities = byId.get(input.board);
			if (!capabilities) return;
			const unsupported = (path: string, what: string) =>
				context.addIssue({
					code: "custom",
					path: [path],
					message: `${input.board} does not support ${what}`,
				});
			if (input.location !== undefined && !capabilities.location)
				unsupported("location", "filtering by location");
			if (
				input.workArrangement !== undefined &&
				!capabilities.workArrangement
			) {
				unsupported("workArrangement", "filtering by work arrangement");
			}
			if (input.page > 1 && !capabilities.paging)
				unsupported("page", "pages past the first");
			if (input.limit > capabilities.maxLimit) {
				context.addIssue({
					code: "too_big",
					origin: "number",
					maximum: capabilities.maxLimit,
					inclusive: true,
					path: ["limit"],
					message: `${input.board} returns at most ${capabilities.maxLimit} jobs per call`,
				});
			}
		});
}

/**
 * Offers only boards that can return a full posting.
 * @param boards The enabled boards.
 * @returns The get_job input schema.
 */
export function getInput(boards: readonly Board[]) {
	return z.object({
		board: z
			.enum(ids(boards.filter((board) => board.capabilities.detail)))
			.describe("Board the id came from"),
		id: z.string().trim().min(1).describe("Job id from search_jobs"),
	});
}
