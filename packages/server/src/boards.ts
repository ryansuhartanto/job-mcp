import type { Board } from "@job-mcp/core";
import { glints } from "@job-mcp/glints";
import {
	browserClearance,
	createJobStreet,
	ORIGIN as JOBSTREET_ORIGIN,
} from "@job-mcp/jobstreet";

import type { Config } from "@/config";

/**
 * Builds the enabled, implemented boards, in the order tools list them.
 * @param config Which boards are on and how to start Chrome.
 * @returns The boards.
 */
export function createBoards(config: Config): Board[] {
	const boards: Board[] = [];
	if (config.boards.glints) boards.push(glints);
	if (config.boards.jobstreet) {
		boards.push(
			createJobStreet(
				browserClearance({
					url: `${JOBSTREET_ORIGIN}/`,
					executablePath: config.chrome.executablePath,
					userDataDir: config.chrome.userDataDir,
				}),
			),
		);
	}
	return boards;
}
