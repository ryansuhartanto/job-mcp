import { globSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

const FIELDS = ["description", "keywords", "author", "license"] as const;

function read(path: string): Record<string, unknown> {
	return JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
}

function pick(pkg: Record<string, unknown>) {
	return Object.fromEntries(FIELDS.map((field) => [field, pkg[field]]));
}

const root = read("package.json");

describe("packages/*/package.json", () => {
	it.each(globSync("packages/*/package.json"))(
		"%s matches the root's metadata",
		(path) => {
			expect(pick(read(path))).toEqual(pick(root));
		},
	);
});
