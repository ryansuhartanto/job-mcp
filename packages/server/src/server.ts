import {
	type Board,
	type HttpClient,
	JobSchema,
	SearchResultSchema,
} from "@job-mcp/core";
import { type CallToolResult, McpServer } from "@modelcontextprotocol/server";

import { describeError } from "@/errors";
import { getInput, searchInput } from "@/tools";

function failure(error: unknown): CallToolResult {
	return {
		isError: true,
		content: [
			{
				type: "text",
				text: describeError(error),
			},
		],
	};
}

function success(value: Record<string, unknown>): CallToolResult {
	return {
		content: [{ type: "text", text: JSON.stringify(value) }],
		structuredContent: value,
	};
}

export function createServer(
	boards: readonly Board[],
	http: HttpClient,
	version: string,
): McpServer {
	const server = new McpServer({ name: "job-mcp", version });
	const byId = new Map(boards.map((board) => [board.id as string, board]));
	const boardFor = (id: string) => {
		const board = byId.get(id);
		if (!board) throw new Error(`${id} is not enabled`);
		return board;
	};
	const context = { http };

	server.registerTool(
		"search_jobs",
		{
			title: "Search jobs",
			description:
				"Search one Indonesian job board. Returns job summaries; use get_job for the full posting.",
			inputSchema: searchInput(boards),
			outputSchema: SearchResultSchema,
			annotations: { readOnlyHint: true, openWorldHint: true },
		},
		async ({ board, ...params }) => {
			try {
				return success(await boardFor(board).search(params, context));
			} catch (error) {
				return failure(error);
			}
		},
	);

	if (boards.some((board) => board.capabilities.detail)) {
		server.registerTool(
			"get_job",
			{
				title: "Get job",
				description:
					"Full posting for a job found with search_jobs, including its HTML description.",
				inputSchema: getInput(boards),
				outputSchema: JobSchema,
				annotations: { readOnlyHint: true, openWorldHint: true },
			},
			async ({ board, id }) => {
				try {
					const job = await boardFor(board).get(id, context);
					return job
						? success(job)
						: failure(new Error(`${board} has no job ${id}`));
				} catch (error) {
					return failure(error);
				}
			},
		);
	}

	return server;
}
