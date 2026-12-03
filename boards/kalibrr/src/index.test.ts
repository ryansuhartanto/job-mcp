import { fakeHttp } from "@job-mcp/core/testing";
// oxlint-disable vitest/no-disabled-tests -- kalibrr is set up but not implemented yet, so its specs stay skipped.
import { describe, expect, it } from "vite-plus/test";

import { kalibrr } from "@/index";

describe.skip("kalibrr", () => {
	it("searches Indonesia with limit, offset, text and location", async () => {
		const http = fakeHttp({ jobs: [], count: 0 });

		await kalibrr.search(
			{ query: "frontend", location: "Jakarta", page: 3, limit: 20 },
			{ http },
		);

		const url = new URL(http.calls[0]?.url ?? "");
		expect(url.origin + url.pathname).toBe(
			"https://www.kalibrr.com/kjs/job_board/search",
		);
		expect(Object.fromEntries(url.searchParams)).toMatchObject({
			limit: "20",
			offset: "40",
			text: "frontend",
			country: "Indonesia",
			location: "Jakarta",
		});
	});

	it("links a job under its company code", async () => {
		const http = fakeHttp({
			jobs: [{ id: 1, name: "Frontend", company_info: { code: "acme" } }],
			count: 1,
		});

		const result = await kalibrr.search(
			{ query: "frontend", page: 1, limit: 20 },
			{ http },
		);

		expect(result.jobs[0]?.url).toBe("https://www.kalibrr.com/c/acme/jobs/1");
	});
});
