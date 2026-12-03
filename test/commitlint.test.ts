import { describe, expect, it } from "vite-plus/test";

import config from "../commitlint.config.ts";

const ignored = (message: string) =>
	config.ignores.some((ignore) => ignore(message));

describe("commitlint ignores", () => {
	it("skips Dependabot's single and grouped bumps", () => {
		expect(
			ignored(
				":arrow_up: ci(deps): Bump sigstore/cosign-installer from 4.1.2 to 4.1.4 in the actions group",
			),
		).toBe(true);
		expect(
			ignored(":arrow_up: build(deps): Bump zod from 4.6.7 to 4.7.0"),
		).toBe(true);
		expect(
			ignored(
				":arrow_up: build(deps-dev): Bump the voidzero group with 2 updates",
			),
		).toBe(true);
	});

	it("still lints everything else", () => {
		expect(ignored(":arrow_up: build(deps): bump zod")).toBe(false);
		expect(ignored(":sparkles: feat: Bump the version")).toBe(false);
		expect(ignored(":arrow_up: chore(deps): Bump zod")).toBe(false);
	});
});
