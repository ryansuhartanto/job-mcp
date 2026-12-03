import { nonBlank } from "@job-mcp/core";
import * as z from "zod";

const Switch = z
	.enum(["true", "false", "1", "0", ""])
	.optional()
	.transform((value) => value !== "false" && value !== "0");

const Path = z
	.string()
	.optional()
	.transform((value) => nonBlank(value));

const Env = z.object({
	JOB_MCP_GLINTS: Switch,
	JOB_MCP_JOBSTREET: Switch,
	CHROME_PATH: Path,
	JOB_MCP_CHROME_PROFILE: Path,
});

export interface Config {
	readonly boards: {
		readonly glints: boolean;
		readonly jobstreet: boolean;
	};
	readonly chrome: {
		readonly executablePath: string | undefined;
		readonly userDataDir: string | undefined;
	};
}

/**
 * Reads the server's settings. Every implemented board is on unless its switch is "false" or "0".
 * @param env The process environment.
 * @returns The settings.
 * @throws {Error} When a variable has a value it cannot take.
 */
export function readConfig(env: Record<string, string | undefined>): Config {
	const parsed = Env.safeParse(env);
	if (!parsed.success) {
		const issue = parsed.error.issues[0];
		throw new Error(`Invalid ${issue?.path.join(".")}: ${issue?.message}`);
	}
	const vars = parsed.data;
	return {
		boards: { glints: vars.JOB_MCP_GLINTS, jobstreet: vars.JOB_MCP_JOBSTREET },
		chrome: {
			executablePath: vars.CHROME_PATH,
			userDataDir: vars.JOB_MCP_CHROME_PROFILE,
		},
	};
}
