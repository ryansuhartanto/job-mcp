import { HttpError } from "@job-mcp/core";
import { fakeHttp } from "@job-mcp/core/testing";
import { describe, expect, it } from "vite-plus/test";

import detail from "@/fixtures/detail.json";
import search from "@/fixtures/search.json";
import { glints } from "@/index";

describe("glints.search", () => {
	it("asks for the whole first page with a deviceid cookie and the narrowed arrangement", async () => {
		const http = fakeHttp(search);

		await glints.search(
			{ query: "frontend", workArrangement: ["remote"], page: 1, limit: 10 },
			{ http },
		);

		const [call] = http.calls;
		expect(call?.url).toBe("https://glints.com/api/v2/graphql?op=searchJobsV3");
		expect(call?.options.headers?.["Cookie"]).toMatch(
			/^deviceid=[\da-f-]{36}$/,
		);
		expect(call?.options.body).toMatchObject({
			operationName: "searchJobsV3",
			variables: {
				data: {
					CountryCode: "ID",
					SearchTerm: "frontend",
					page: 1,
					pageSize: 50,
					sortBy: "LATEST",
					workArrangementOptions: ["REMOTE"],
				},
			},
		});
	});

	it("leaves the arrangement filter out when every arrangement is wanted", async () => {
		const http = fakeHttp(search);

		await glints.search(
			{
				query: "frontend",
				workArrangement: ["remote", "hybrid", "onsite"],
				page: 1,
				limit: 10,
			},
			{ http },
		);

		expect(http.calls[0]?.options.body).not.toHaveProperty(
			"variables.data.workArrangementOptions",
		);
	});

	it("keeps only titles matching the query and maps them", async () => {
		const result = await glints.search(
			{ query: "frontend", page: 1, limit: 10 },
			{ http: fakeHttp(search) },
		);

		expect(result.jobs.map((job) => job.title)).toEqual([
			"Frontend Developer",
			"Frontend Developer",
		]);
		expect(result.jobs[0]).toEqual({
			board: "glints",
			id: "43445430-7936-45a6-882a-68c1d3de4eaa",
			title: "Frontend Developer",
			company: "DMS Group",
			companyId: "d1909a84-d60d-455e-b469-4bef07ca3e92",
			companyUrl:
				"https://glints.com/id/companies/d1909a84-d60d-455e-b469-4bef07ca3e92",
			url: "https://glints.com/id/opportunities/jobs/43445430-7936-45a6-882a-68c1d3de4eaa",
			location: "Jatinegara, Jakarta Timur, DKI Jakarta",
			city: "Jakarta Timur",
			region: "DKI Jakarta",
			workArrangement: "remote",
			employmentType: "Internship",
			createdAt: "2026-04-18T11:46:44.638Z",
			updatedAt: "2026-11-26T18:12:41.421Z",
			salary: undefined,
			experienceYears: { min: 0, max: 1 },
		});
	});

	it("maps a shown BASIC salary", async () => {
		const result = await glints.search(
			{ query: "full stack", page: 1, limit: 10 },
			{ http: fakeHttp(search) },
		);

		expect(result.jobs[0]?.salary).toEqual({
			text: "IDR 3,500,000–5,000,000 / month",
			min: 3_500_000,
			max: 5_000_000,
			currency: "IDR",
			period: "month",
		});
	});

	it("cuts the matches to the limit and says more exist", async () => {
		const result = await glints.search(
			{ query: "developer", page: 1, limit: 1 },
			{ http: fakeHttp(search) },
		);

		expect(result.jobs).toHaveLength(1);
		expect(result.hasMore).toBe(true);
	});

	it("retries without the arrangement filter when Glints rejects it, then filters here", async () => {
		const rejected = {
			errors: [{ message: "bad", extensions: { code: "BAD_USER_INPUT" } }],
		};
		const onsite = structuredClone(search) as {
			data: {
				searchJobsV3: { jobsInPage: { workArrangementOption: string }[] };
			};
		};
		const [first] = onsite.data.searchJobsV3.jobsInPage;
		if (first) first.workArrangementOption = "ONSITE";
		const http = fakeHttp(rejected, onsite);

		const result = await glints.search(
			{ query: "frontend", workArrangement: ["remote"], page: 1, limit: 10 },
			{ http },
		);

		expect(http.calls).toHaveLength(2);
		expect(http.calls[1]?.options.body).not.toHaveProperty(
			"variables.data.workArrangementOptions",
		);
		expect(result.jobs.map((job) => job.workArrangement)).toEqual(["remote"]);
	});

	it("retries the same way when Glints answers 400", async () => {
		const http = fakeHttp(new HttpError("Glints", "status", 400), search);

		const result = await glints.search(
			{ query: "frontend", workArrangement: ["hybrid"], page: 1, limit: 10 },
			{ http },
		);

		expect(http.calls).toHaveLength(2);
		expect(result.jobs).toEqual([]);
	});
});

describe("glints.get", () => {
	it("maps the job with its description as HTML", async () => {
		const job = await glints.get("43445430-7936-45a6-882a-68c1d3de4eaa", {
			http: fakeHttp(detail),
		});

		expect(job).toMatchObject({
			title: "Frontend Developer",
			company: "DMS Group",
			expired: false,
		});
		expect(job?.description).toMatch(
			/^<p><strong>Deskripsi Pekerjaan<\/strong><\/p><p>/,
		);
	});

	it("marks a job that is no longer open as expired", async () => {
		const closed = structuredClone(detail) as {
			data: { getJobById: { status: string } };
		};
		closed.data.getJobById.status = "CLOSED";

		expect(await glints.get("x", { http: fakeHttp(closed) })).toMatchObject({
			expired: true,
		});
	});

	it("returns undefined for an unknown or malformed id", async () => {
		expect(
			await glints.get("x", {
				http: fakeHttp(new HttpError("Glints", "status", 404)),
			}),
		).toBeUndefined();
		expect(
			await glints.get("1", {
				http: fakeHttp(new HttpError("Glints", "status", 400)),
			}),
		).toBeUndefined();
	});
});
