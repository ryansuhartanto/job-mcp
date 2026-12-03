import { createHttpClient } from "@job-mcp/core";
import { glints } from "@job-mcp/glints";
import { browserClearance, createJobStreet, ORIGIN } from "@job-mcp/jobstreet";
import { describe, expect, it } from "vite-plus/test";

import { readConfig } from "@/config";

// Hits the real sites and launches Chrome, so it runs only on request.
describe.runIf(process.env["LIVE_TESTS"] === "1")("live", () => {
	const { chrome } = readConfig(process.env);
	const http = createHttpClient();

	it("glints searches and gets a job", { timeout: 30_000 }, async () => {
		const result = await glints.search(
			{ query: "developer", page: 1, limit: 5 },
			{ http },
		);
		expect(result.jobs.length).toBeGreaterThan(0);

		const job = await glints.get(result.jobs[0]?.id ?? "", { http });
		expect(job?.description).toBeTruthy();
	});

	it(
		"stealthcdp's Chrome earns a cf_clearance that plain fetch can use",
		{ timeout: 90_000 },
		async () => {
			const clearance = await browserClearance({
				url: `${ORIGIN}/`,
				...chrome,
			}).get();

			expect(clearance.cookie).toMatch(/^cf_clearance=/);
			expect(clearance.userAgent).not.toContain("Headless");
		},
	);

	it(
		"jobstreet searches and gets a job through the clearance",
		{ timeout: 90_000 },
		async () => {
			const jobstreet = createJobStreet(
				browserClearance({ url: `${ORIGIN}/`, ...chrome }),
			);

			const result = await jobstreet.search(
				{ query: "developer", page: 1, limit: 5 },
				{ http },
			);
			expect(result.jobs.length).toBeGreaterThan(0);

			const job = await jobstreet.get(result.jobs[0]?.id ?? "", { http });
			expect(job?.description).toBeTruthy();
		},
	);
});
