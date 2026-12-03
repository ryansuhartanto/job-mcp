import { fakeHttp } from "@job-mcp/core/testing";
// oxlint-disable vitest/no-disabled-tests -- dealls is set up but not implemented yet, so its specs stay skipped.
import { describe, expect, it } from "vite-plus/test";

import { dealls } from "@/index";

describe.skip("dealls", () => {
	it("searches with page, limit and search", async () => {
		const http = fakeHttp({ data: { docs: [], totalPages: 1 } });

		await dealls.search({ query: "frontend", page: 2, limit: 20 }, { http });

		const url = new URL(http.calls[0]?.url ?? "");
		expect(url.origin + url.pathname).toBe(
			"https://api.sejutacita.id/v1/explore-job/job",
		);
		expect(Object.fromEntries(url.searchParams)).toMatchObject({
			page: "2",
			limit: "20",
			search: "frontend",
		});
	});

	it("gets a job by its slug", async () => {
		const http = fakeHttp({ data: {} });

		await dealls.get("frontend-engineer-abc", { http });

		expect(http.calls[0]?.url).toBe(
			"https://api.sejutacita.id/v1/job-portal/job/slug/frontend-engineer-abc",
		);
	});
});
