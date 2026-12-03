import { CryptoHasher, file, Glob, write } from "bun";

import server from "../server.json";

// Lists every bundle in dist/ as an mcpb package, at the URL the release serves it from.
const files = await Array.fromAsync(new Glob("dist/*.mcpb").scan());
if (files.length === 0) throw new Error("no bundles in dist/");

const packages = await Promise.all(
	files.toSorted().map(async (path) => {
		const name = path.slice("dist/".length);
		const hasher = new CryptoHasher("sha256");
		hasher.update(await file(path).arrayBuffer());
		return {
			registryType: "mcpb",
			identifier: `${server.repository.url}/releases/download/v${server.version}/${name}`,
			fileSha256: hasher.digest("hex"),
			transport: { type: "stdio" },
		};
	}),
);

await write(
	"server.json",
	`${JSON.stringify({ ...server, packages }, undefined, "\t")}\n`,
);
