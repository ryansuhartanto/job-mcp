import { mkdir, rm } from "node:fs/promises";

import { $, argv, write } from "bun";

import manifest from "../manifest.json";
import { version } from "../package.json";

const PLATFORMS = {
	linux: "linux",
	darwin: "darwin",
	windows: "win32",
} as const;

// One bundle per target: mcpb's platform_overrides tell OSes apart but not CPU architectures.
const target =
	argv[2] ??
	`bun-${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`;
const match = /^bun-(linux|darwin|windows)-(x64|arm64)/.exec(target);
if (!match) throw new Error(`Unsupported target ${target}`);
const os = match[1] as keyof typeof PLATFORMS;
const executable = os === "windows" ? "job-mcp.exe" : "job-mcp";

const stage = `dist/${target}`;
await rm(stage, { recursive: true, force: true });
await mkdir(`${stage}/server`, { recursive: true });

await $`bun build --compile --minify --target=${target} src/index.ts --outfile ${stage}/server/${executable}`;

await write(
	`${stage}/manifest.json`,
	JSON.stringify({
		...manifest,
		version,
		compatibility: { platforms: [PLATFORMS[os]] },
		server: {
			...manifest.server,
			entry_point: `server/${executable}`,
			mcp_config: {
				...manifest.server.mcp_config,
				command: `\${__dirname}/server/${executable}`,
			},
		},
	}),
);

await $`mcpb pack ${stage} dist/job-mcp-${version}-${target.replace(/^bun-/, "")}.mcpb`;
