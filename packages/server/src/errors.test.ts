import { describe, expect, it } from "vite-plus/test";

import { describeError } from "@/errors";

describe("describeError", () => {
	it("prints a plain error's message", () => {
		expect(describeError(new Error("boom"))).toBe("boom");
	});

	it("follows the cause chain, outermost first", () => {
		const root = new Error(
			"Chrome not found; set executablePath or CHROME_PATH",
		);
		const error = new Error("Could not start Chrome to pass Cloudflare", {
			cause: root,
		});

		expect(describeError(error)).toBe(
			"Could not start Chrome to pass Cloudflare\nCaused by: Chrome not found; set executablePath or CHROME_PATH",
		);
	});

	it("prints a thrown value or cause that is not an Error", () => {
		expect(describeError("boom")).toBe("boom");
		expect(describeError({ code: "E" })).toBe('{"code":"E"}');
		expect(describeError(new Error("outer", { cause: 42 }))).toBe(
			"outer\nCaused by: 42",
		);
	});
});
