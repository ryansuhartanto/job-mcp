import { fakeHttp } from "@job-mcp/core/testing";
// oxlint-disable vitest/no-disabled-tests -- idbigtech is set up but not implemented yet, so its specs stay skipped.
import { describe, expect, it } from "vite-plus/test";

import { idbigtech } from "@/index";

describe.skip("idbigtech", () => {
	it("searches every company's career API", async () => {
		const http = fakeHttp(...Array.from({ length: 8 }, () => ({})));

		await idbigtech.search({ query: "frontend", page: 1, limit: 50 }, { http });

		expect(http.calls.map((call) => new URL(call.url).host)).toEqual([
			"boards-api.greenhouse.io",
			"api.lever.co",
			"api.smartrecruiters.com",
			"tiketdotcom.wd3.myworkdayjobs.com",
			"careers.blibli.com",
			"api.lifeattiktok.com",
			"ats.workatsea.com",
			"careers.traveloka.com",
		]);
	});
});
