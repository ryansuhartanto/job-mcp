import { describe, expect, it } from "vite-plus/test";

import { createBoards } from "@/boards";
import { readConfig } from "@/config";

describe("readConfig", () => {
	it("turns every implemented board on by default", () => {
		expect(readConfig({})).toEqual({
			boards: { glints: true, jobstreet: true },
			chrome: { executablePath: undefined, userDataDir: undefined },
		});
	});

	it("turns a board off with false or 0", () => {
		expect(
			readConfig({ JOB_MCP_GLINTS: "false", JOB_MCP_JOBSTREET: "0" }).boards,
		).toEqual({
			glints: false,
			jobstreet: false,
		});
	});

	it("rejects a switch that is not a boolean", () => {
		expect(() => readConfig({ JOB_MCP_GLINTS: "no" })).toThrow(
			/JOB_MCP_GLINTS/,
		);
	});

	it("reads the Chrome path and profile, treating blank as unset", () => {
		expect(
			readConfig({
				CHROME_PATH: "/usr/bin/chrome",
				JOB_MCP_CHROME_PROFILE: " ",
			}).chrome,
		).toEqual({
			executablePath: "/usr/bin/chrome",
			userDataDir: undefined,
		});
	});
});

describe("createBoards", () => {
	it("builds only the enabled boards", () => {
		const ids = (env: Record<string, string>) =>
			createBoards(readConfig(env)).map((board) => board.id);

		expect(ids({})).toEqual(["glints", "jobstreet"]);
		expect(ids({ JOB_MCP_JOBSTREET: "false" })).toEqual(["glints"]);
	});
});
