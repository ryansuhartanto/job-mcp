import {
	type Board,
	type BoardContext,
	HttpError,
	type Job,
	type JobSummary,
	type Salary,
	type WorkArrangement,
	amount,
	cleanText,
	formatSalary,
	nonBlank,
	salaryPeriod,
} from "@job-mcp/core";
import * as z from "zod";

import type { ClearanceProvider } from "@/clearance";

export * from "@/clearance";

const LABEL = "JobStreet";
export const ORIGIN = "https://id.jobstreet.com";
const GRAPHQL_URL = `${ORIGIN}/graphql`;
const MAX_PAGE_SIZE = 100;
const NIL_UUID = "00000000-0000-0000-0000-000000000000";

const ARRANGEMENTS = {
	onsite: "1",
	hybrid: "2",
	remote: "3",
} as const satisfies Record<WorkArrangement, string>;
const ARRANGEMENT_BY_ID = new Map(
	Object.entries(ARRANGEMENTS).map(([key, id]) => [
		id as string,
		key as WorkArrangement,
	]),
);

const SEARCH_QUERY =
	"query JobSearchV7($params: JobSearchV7QueryInput!, $locale: Locale!) { jobSearchV7(params: $params) { results { jobs { id title abstract advertiser { id name } organisation { companyProfileUrl } location { countryCode displayName { text } } listedAt { dateTimeUtc } salary { min max currency period } cjs { salary { hideSalary displayValue } workTypes { name(locale: $locale) } } workArrangements { id } } pagination { page pageSize resultCount } } } }";
// The server rejects variables the query does not declare, so these stay in step with `detailVariables`.
const DETAIL_QUERY =
	'query jobDetails($jobId: ID!, $jobDetailsViewedCorrelationId: String!, $sessionId: String!, $zone: Zone!, $locale: Locale!, $languageCode: LanguageCodeIso!) { jobDetails(id: $jobId, tracking: {channel: "WEB", jobDetailsViewedCorrelationId: $jobDetailsViewedCorrelationId, sessionId: $sessionId}) { job { id title isExpired content(platform: WEB) abstract salary { label currencyLabel(zone: $zone) } workTypes { label(locale: $locale) } listedAt { dateTimeUtc } location { label(locale: $locale, type: LONG) } advertiser { id name(locale: $locale) } classifications { label(languageCode: $languageCode) } shareLink(platform: WEB, zone: $zone, locale: $locale) } companyProfile(zone: $zone) { companyNameSlug } } }';

const SearchJobSchema = z.object({
	id: z.string(),
	title: z.string(),
	abstract: z.string().nullish(),
	advertiser: z
		.object({ id: z.string().nullish(), name: z.string().nullish() })
		.nullish(),
	organisation: z
		.object({ companyProfileUrl: z.url().nullish().catch(undefined) })
		.nullish(),
	location: z
		.object({
			countryCode: z.string().nullish(),
			displayName: z.object({ text: z.string().nullish() }).nullish(),
		})
		.nullish(),
	listedAt: z.object({ dateTimeUtc: z.string().nullish() }).nullish(),
	salary: z
		.object({
			min: z.number().nullish(),
			max: z.number().nullish(),
			currency: z.string().nullish(),
			period: z.string().nullish(),
		})
		.nullish(),
	cjs: z
		.object({
			salary: z
				.object({
					hideSalary: z.boolean().nullish(),
					displayValue: z.string().nullish(),
				})
				.nullish(),
			workTypes: z.array(z.object({ name: z.string().nullish() })).nullish(),
		})
		.nullish(),
	workArrangements: z.array(z.object({ id: z.string().nullish() })).nullish(),
});
type SearchJob = z.infer<typeof SearchJobSchema>;

const GraphqlErrors = z
	.array(
		z.object({
			extensions: z.object({ code: z.string() }).partial().nullish(),
		}),
	)
	.nullish();

const SearchResponse = z.object({
	data: z
		.object({
			jobSearchV7: z
				.object({
					results: z.object({
						jobs: z.array(z.unknown()).nullish(),
						pagination: z.object({ resultCount: z.int().nullish() }).nullish(),
					}),
				})
				.nullish(),
		})
		.nullish(),
	errors: GraphqlErrors,
});

const DetailJob = z.object({
	id: z.string(),
	title: z.string(),
	isExpired: z.boolean().nullish(),
	content: z.string().nullish(),
	abstract: z.string().nullish(),
	salary: z.object({ label: z.string().nullish() }).nullish(),
	workTypes: z.object({ label: z.string().nullish() }).nullish(),
	listedAt: z.object({ dateTimeUtc: z.string().nullish() }).nullish(),
	location: z.object({ label: z.string().nullish() }).nullish(),
	advertiser: z
		.object({ id: z.string().nullish(), name: z.string().nullish() })
		.nullish(),
	classifications: z.array(z.object({ label: z.string().nullish() })).nullish(),
});

const DetailResponse = z.object({
	data: z
		.object({
			jobDetails: z
				.object({
					job: DetailJob.nullish(),
					companyProfile: z
						.object({ companyNameSlug: z.string().nullish() })
						.nullish(),
				})
				.nullish(),
		})
		.nullish(),
	errors: GraphqlErrors,
});

export function jobUrl(id: string): string {
	return `${ORIGIN}/job/${encodeURIComponent(id)}`;
}

/** The label JobStreet gives a job open anywhere in the country. */
const COUNTRY_LABEL = "Indonesia";

function place(label: string | null | undefined) {
	const text = nonBlank(label);
	const parts = (text ?? "")
		.split(",")
		.map((part) => part.trim())
		.filter(Boolean);
	// A one-part label is the country or a province ("Jakarta").
	if (parts.length === 1)
		return {
			location: text,
			region: text === COUNTRY_LABEL ? undefined : text,
		};
	const [city, region] = parts;
	return { location: text, city, region };
}

const WORK_TYPES = new Map([
	["Full time", "Full-time"],
	["Part time", "Part-time"],
]);

function workType(name: string | null | undefined) {
	const text = nonBlank(name);
	return text === undefined ? undefined : (WORK_TYPES.get(text) ?? text);
}

function salary(job: SearchJob): Salary | undefined {
	if (!job.salary || job.cjs?.salary?.hideSalary) return undefined;
	const min = amount(job.salary.min);
	const max = amount(job.salary.max);
	if (min === undefined && max === undefined) return undefined;
	const currency = nonBlank(job.salary.currency)?.toUpperCase();
	const period = salaryPeriod(job.salary.period);
	return {
		text:
			job.cjs?.salary?.displayValue ?? formatSalary(min, max, currency, period),
		min,
		max,
		currency,
		period,
	};
}

/**
 * Maps a JobStreet search result to the shared summary shape.
 * @param job A job from JobSearchV7.
 * @returns The summary, or `undefined` for a job outside Indonesia or without a company.
 */
export function toSummary(job: SearchJob): JobSummary | undefined {
	const company = cleanText(job.advertiser?.name);
	if (!company) return undefined;
	const country = job.location?.countryCode;
	if (country && country.toUpperCase() !== "ID") return undefined;
	const workTypes = job.cjs?.workTypes
		?.map((type) => workType(type.name))
		.filter(Boolean);
	return {
		board: "jobstreet",
		id: job.id,
		title: job.title,
		company,
		companyId: job.advertiser?.id ?? undefined,
		companyUrl: job.organisation?.companyProfileUrl ?? undefined,
		url: jobUrl(job.id),
		...place(job.location?.displayName?.text),
		workArrangement: job.workArrangements
			?.map((item) => ARRANGEMENT_BY_ID.get(item.id ?? ""))
			.find((item) => item !== undefined),
		employmentType: workTypes?.length ? workTypes.join(", ") : undefined,
		createdAt: job.listedAt?.dateTimeUtc ?? undefined,
		salary: salary(job),
		abstract: job.abstract ?? undefined,
	};
}

/**
 * Drops the empty paragraphs JobStreet leaves at the end of descriptions.
 * @param html The description as JobStreet sends it.
 * @returns The trimmed HTML, or `undefined` when nothing is left.
 */
function trimContent(html: string | null | undefined) {
	return nonBlank(html?.replace(/(?:<p>\s*(?:<br\s*\/?>\s*)?<\/p>\s*)+$/i, ""));
}

function detailVariables(jobId: string) {
	return {
		jobId,
		jobDetailsViewedCorrelationId: NIL_UUID,
		sessionId: NIL_UUID,
		zone: "asia-4",
		locale: "en-ID",
		languageCode: "en",
	};
}

export function createJobStreet(clearance: ClearanceProvider): Board {
	/**
	 * Posts through Cloudflare, getting a fresh clearance once if the cached one is challenged.
	 * @param context Holds the HTTP client.
	 * @param body The GraphQL request.
	 * @param retry Whether a 403 may still be retried.
	 * @returns The parsed JSON response.
	 */
	async function post(
		context: BoardContext,
		body: unknown,
		retry = true,
	): Promise<unknown> {
		const { cookie, userAgent } = await clearance.get();
		try {
			return await context.http.json(GRAPHQL_URL, {
				label: LABEL,
				body,
				headers: {
					"Cookie": cookie,
					"User-Agent": userAgent,
					"seek-request-brand": "jobstreet",
					"seek-request-country": "ID",
				},
			});
		} catch (error) {
			if (retry && error instanceof HttpError && error.status === 403) {
				clearance.invalidate();
				return post(context, body, false);
			}
			throw error;
		}
	}

	return {
		id: "jobstreet",
		label: LABEL,
		// listedAt can be months after the id's era, so it is not the creation time.
		createdAt: "listed",
		capabilities: {
			detail: true,
			location: true,
			workArrangement: true,
			paging: true,
			maxLimit: MAX_PAGE_SIZE,
		},

		async search(params, context) {
			const arrangements = [...new Set(params.workArrangement)];
			const raw = await post(context, {
				operationName: "JobSearchV7",
				variables: {
					locale: "en-ID",
					params: {
						searchIntent: {
							country: "ID",
							locale: "en-ID",
							text: params.query,
							...(params.location ? { where: params.location } : {}),
							...(arrangements.length > 0 && arrangements.length < 3
								? {
										filter: {
											workArrangementId: arrangements
												.map((item) => ARRANGEMENTS[item])
												.toSorted(),
										},
									}
								: {}),
						},
						searchContext: {
							brand: "jobstreet",
							channel: "web",
							solVisitorId: crypto.randomUUID(),
							intent: "SEARCH",
							source: "FE_HOME",
						},
						responseConfig: {
							results: ["jobs"],
							representations: ["uiV1"],
							page: params.page,
							pageSize: params.limit,
						},
						sessionId: crypto.randomUUID(),
					},
				},
				query: SEARCH_QUERY,
			});
			const response = SearchResponse.safeParse(raw);
			const results = response.data?.data?.jobSearchV7?.results;
			if (!results) {
				const code = response.data?.errors?.[0]?.extensions?.code;
				throw code
					? new Error(`${LABEL} search failed (${code})`)
					: new HttpError(LABEL, "invalid");
			}
			const total = results.pagination?.resultCount ?? undefined;
			const jobs = (results.jobs ?? [])
				.map((item) => SearchJobSchema.safeParse(item))
				.map((parsed) => (parsed.success ? toSummary(parsed.data) : undefined))
				.filter((job) => job !== undefined);
			return {
				board: "jobstreet",
				query: params.query,
				page: params.page,
				total,
				hasMore: total !== undefined && params.page * params.limit < total,
				jobs,
			};
		},

		async get(id, context): Promise<Job | undefined> {
			const raw = await post(context, {
				operationName: "jobDetails",
				variables: detailVariables(id),
				query: DETAIL_QUERY,
			});
			const response = DetailResponse.safeParse(raw);
			if (!response.success) throw new HttpError(LABEL, "invalid");
			const details = response.data.data?.jobDetails;
			const job = details?.job;
			if (!job) {
				const code = response.data.errors?.[0]?.extensions?.code;
				if (code && code !== "NOT_FOUND")
					throw new Error(`${LABEL} job lookup failed (${code})`);
				return undefined;
			}
			const label = job.salary?.label?.trim();
			const slug = details.companyProfile?.companyNameSlug;
			return {
				board: "jobstreet",
				id: job.id,
				title: job.title,
				company: cleanText(job.advertiser?.name) ?? "",
				companyId: job.advertiser?.id ?? undefined,
				companyUrl: slug
					? `${ORIGIN}/companies/${encodeURIComponent(slug)}`
					: undefined,
				url: jobUrl(job.id),
				...place(job.location?.label),
				employmentType: workType(job.workTypes?.label),
				createdAt: job.listedAt?.dateTimeUtc ?? undefined,
				salary: label ? { text: label } : undefined,
				abstract: job.abstract ?? undefined,
				category: job.classifications?.[0]?.label ?? undefined,
				description: trimContent(job.content),
				expired: job.isExpired ?? false,
			};
		},
	};
}
