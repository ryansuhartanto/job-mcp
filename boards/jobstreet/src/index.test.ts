import { HttpError } from "@job-mcp/core";
import { fakeHttp } from "@job-mcp/core/testing";
import { describe, expect, it } from "vite-plus/test";

import type { ClearanceProvider } from "@/clearance";
import detail from "@/fixtures/detail.json";
import search from "@/fixtures/search.json";
import { createJobStreet } from "@/index";

function fakeClearance() {
	let issued = 0;
	const provider: ClearanceProvider & {
		readonly issued: number;
		invalidated: number;
	} = {
		invalidated: 0,
		get issued() {
			return issued;
		},
		get() {
			issued += 1;
			return Promise.resolve({
				cookie: `cf_clearance=c${issued}`,
				userAgent: "Browser UA",
			});
		},
		invalidate() {
			provider.invalidated += 1;
		},
	};
	return provider;
}

describe("jobstreet.search", () => {
	it("posts JobSearchV7 with the clearance cookie, its user agent and SEEK headers", async () => {
		const http = fakeHttp(search);
		const board = createJobStreet(fakeClearance());

		await board.search(
			{
				query: "frontend",
				location: "Jakarta",
				workArrangement: ["remote", "hybrid"],
				page: 2,
				limit: 5,
			},
			{ http },
		);

		const [call] = http.calls;
		expect(call?.url).toBe("https://id.jobstreet.com/graphql");
		expect(call?.options.headers).toEqual({
			"Cookie": "cf_clearance=c1",
			"User-Agent": "Browser UA",
			"seek-request-brand": "jobstreet",
			"seek-request-country": "ID",
		});
		expect(call?.options.body).toMatchObject({
			operationName: "JobSearchV7",
			variables: {
				locale: "en-ID",
				params: {
					searchIntent: {
						country: "ID",
						text: "frontend",
						where: "Jakarta",
						filter: { workArrangementId: ["2", "3"] },
					},
					responseConfig: { page: 2, pageSize: 5 },
				},
			},
		});
	});

	it("maps results and pages from the total", async () => {
		const result = await createJobStreet(fakeClearance()).search(
			{ query: "frontend", page: 1, limit: 5 },
			{ http: fakeHttp(search) },
		);

		expect(result).toMatchObject({
			board: "jobstreet",
			page: 1,
			total: 532,
			hasMore: true,
		});
		expect(result.jobs).toHaveLength(5);
		expect(result.jobs[0]).toEqual({
			board: "jobstreet",
			id: "96058288",
			title: "Frontend Reactjs Developer",
			company: "PT Platinumetrix Global Inovasi",
			companyId: "61020132",
			companyUrl:
				"https://id.jobstreet.com/companies/platinumetrix-global-innovations-168559044458671",
			url: "https://id.jobstreet.com/job/96058288",
			location: "South Tangerang, Banten",
			city: "South Tangerang",
			region: "Banten",
			workArrangement: "onsite",
			employmentType: "Contract/Temp",
			createdAt: "2026-11-23T07:05:15.000Z",
			salary: {
				text: "Rp\u00A010.000.000 – Rp\u00A012.000.000 per month",
				min: 10_000_000,
				max: 12_000_000,
				currency: "IDR",
				period: "month",
			},
			abstract:
				"Kembangkan solusi frontend end-to-end dan berkontribusi pada inovasi teknologi perbankan.",
		});
	});

	it("reads a one-part location as the province", async () => {
		const result = await createJobStreet(fakeClearance()).search(
			{ query: "frontend", page: 1, limit: 5 },
			{ http: fakeHttp(search) },
		);

		expect(result.jobs[1]).toMatchObject({
			location: "Jakarta",
			region: "Jakarta",
		});
		expect(result.jobs[1]).not.toHaveProperty("city");
	});

	it("spells work types with a hyphen like Glints", async () => {
		const result = await createJobStreet(fakeClearance()).search(
			{ query: "frontend", page: 1, limit: 5 },
			{ http: fakeHttp(search) },
		);

		expect(result.jobs[1]?.employmentType).toBe("Full-time");
	});

	it("leaves out a salary the advertiser hid", async () => {
		const result = await createJobStreet(fakeClearance()).search(
			{ query: "frontend", page: 1, limit: 5 },
			{ http: fakeHttp(search) },
		);

		expect(result.jobs[2]).toMatchObject({
			title: "Digital Front End (DFE) Engineer",
			salary: undefined,
		});
	});

	it("gets a fresh clearance once when Cloudflare answers 403", async () => {
		const clearance = fakeClearance();
		const http = fakeHttp(new HttpError("JobStreet", "status", 403), search);

		await createJobStreet(clearance).search(
			{ query: "frontend", page: 1, limit: 5 },
			{ http },
		);

		expect(clearance.invalidated).toBe(1);
		expect(http.calls.map((call) => call.options.headers?.["Cookie"])).toEqual([
			"cf_clearance=c1",
			"cf_clearance=c2",
		]);
	});

	it("gives up after the second 403", async () => {
		const forbidden = new HttpError("JobStreet", "status", 403);
		const http = fakeHttp(forbidden, forbidden);

		await expect(
			createJobStreet(fakeClearance()).search(
				{ query: "frontend", page: 1, limit: 5 },
				{ http },
			),
		).rejects.toBe(forbidden);
	});
});

describe("jobstreet.get", () => {
	it("maps the job and trims trailing empty paragraphs from the description", async () => {
		const withTail = structuredClone(detail) as {
			data: { jobDetails: { job: { content: string } } };
		};
		withTail.data.jobDetails.job.content += "<p><br></p><p> </p>";

		const job = await createJobStreet(fakeClearance()).get("96058288", {
			http: fakeHttp(withTail),
		});

		expect(job).toMatchObject({
			board: "jobstreet",
			id: "96058288",
			title: "Frontend Reactjs Developer",
			company: "PT Platinumetrix Global Inovasi",
			companyId: "61020132",
			companyUrl:
				"https://id.jobstreet.com/companies/platinumetrix-global-innovations-168559044458671",
			url: "https://id.jobstreet.com/job/96058288",
			expired: false,
		});
		expect(job?.description).not.toMatch(/<p>\s*(<br>)?\s*<\/p>$/);
	});

	it(
		"trims a long run of spaces in linear time",
		{ timeout: 1000 },
		async () => {
			const long = structuredClone(detail) as {
				data: { jobDetails: { job: { content: string } } };
			};
			const content = `<p>${" ".repeat(100_000)}x`;
			long.data.jobDetails.job.content = content;

			const job = await createJobStreet(fakeClearance()).get("96058288", {
				http: fakeHttp(long),
			});

			expect(job?.description).toBe(content.trim());
		},
	);

	it("returns undefined for an unknown id", async () => {
		const job = await createJobStreet(fakeClearance()).get("1", {
			// JobStreet answers null for an id it does not know.
			// oxlint-disable-next-line unicorn/no-null
			http: fakeHttp({ data: { jobDetails: null } }),
		});

		expect(job).toBeUndefined();
	});
});
