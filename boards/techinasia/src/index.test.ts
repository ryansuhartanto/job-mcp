import { fakeHttp } from "@job-mcp/core/testing";
// oxlint-disable vitest/no-disabled-tests -- techinasia is set up but not implemented yet, so its specs stay skipped.
import { describe, expect, it } from "vite-plus/test";

import { techinasia } from "@/index";

describe.skip("techinasia", () => {
	it("searches with query, page and per_page, stopping at last_page", async () => {
		const http = fakeHttp({ data: [], last_page: 1 });

		const result = await techinasia.search(
			{ query: "frontend", page: 1, limit: 20 },
			{ http },
		);

		const url = new URL(http.calls[0]?.url ?? "");
		expect(url.origin + url.pathname).toBe(
			"https://www.techinasia.com/api/2.0/job-postings",
		);
		expect(Object.fromEntries(url.searchParams)).toMatchObject({
			query: "frontend",
			page: "1",
			per_page: "20",
		});
		expect(result.hasMore).toBe(false);
	});
});
