import { $, argv, file, write } from "bun";

const input = argv[2];
if (!input) throw new Error("usage: bun run bump <version|major|minor|patch>");

const status = await $`git status --porcelain`.text();
if (status.trim()) throw new Error("working directory not clean");

const root = await $`bun pm version ${input} --no-git-tag-version`.text();
const version = root.trimEnd().slice(1); // remove v and trailing newlines

await $`bun pm pkg set version=${version} --cwd packages/server`;
for (const path of [
	"packages/server/manifest.json",
	"packages/server/server.json",
]) {
	const json = (await file(path).json()) as Record<string, unknown>;
	await write(
		path,
		`${JSON.stringify({ ...json, version }, undefined, "\t")}\n`,
	);
}
await $`bun install --ignore-scripts`;
await $`git commit -am ${`:bookmark: build(release): ${version}`}`;
await $`git tag -m ${`:bookmark: build(release): ${version}`} v${version}`;
