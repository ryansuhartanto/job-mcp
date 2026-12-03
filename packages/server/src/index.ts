import { createHttpClient } from "@job-mcp/core";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";

import { createBoards } from "@/boards";
import { readConfig } from "@/config";
import { createServer } from "@/server";

import { version } from "../package.json";

const server = createServer(
	createBoards(readConfig(process.env)),
	createHttpClient(),
	version,
);
await server.connect(new StdioServerTransport());
