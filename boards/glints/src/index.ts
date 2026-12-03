import {
	type Board,
	type BoardContext,
	HttpError,
	type Job,
	type JobSummary,
	type Salary,
	type WorkArrangement,
	amount,
	formatSalary,
	nonBlank,
	salaryPeriod,
	titleMatches,
} from "@job-mcp/core";
import * as z from "zod";

import { DraftParseError, draftToHtml } from "@/draft";

const LABEL = "Glints";
const GRAPHQL_URL = "https://glints.com/api/v2/graphql";
/** Logged out, Glints serves page 1 only, at most 50 jobs. */
const PAGE_SIZE = 50;

const ARRANGEMENTS = {
	remote: "REMOTE",
	hybrid: "HYBRID",
	onsite: "ONSITE",
} as const satisfies Record<WorkArrangement, string>;
const ARRANGEMENT_BY_CODE = new Map(
	Object.entries(ARRANGEMENTS).map(([key, code]) => [
		code as string,
		key as WorkArrangement,
	]),
);

const EMPLOYMENT_TYPES = new Map([
	["FULL_TIME", "Full-time"],
	["PART_TIME", "Part-time"],
	["CONTRACT", "Contract"],
	["INTERNSHIP", "Internship"],
	["FREELANCE", "Freelance"],
	["PROJECT_BASED", "Project-based"],
	["DAILY", "Daily"],
]);

const REJECTED_INPUT = new Set(["GRAPHQL_VALIDATION_FAILED", "BAD_USER_INPUT"]);

const FIELDS =
	"id title type workArrangementOption status createdAt updatedAt minYearsOfExperience maxYearsOfExperience shouldShowSalary salaries { salaryType salaryMode maxAmount minAmount CurrencyCode } company { id name brandName } city { name } country { code name } location { name formattedName administrativeLevelName level parents { name formattedName administrativeLevelName level } }";
const SEARCH_QUERY = `query searchJobsV3($data: JobSearchConditionInput!) { searchJobsV3(data: $data) { hasMore jobsInPage { ${FIELDS} } } }`;
const DETAIL_QUERY = `query getJobById($id: String!) { getJobById(id: $id) { ${FIELDS} descriptionJsonString } }`;

const Place = z.object({
	name: z.string().nullish(),
	level: z.number().nullish(),
});

const GlintsJobSchema = z.object({
	id: z.string(),
	title: z.string(),
	type: z.string().nullish(),
	workArrangementOption: z.string().nullish(),
	status: z.string().nullish(),
	createdAt: z.string().nullish(),
	updatedAt: z.string().nullish(),
	minYearsOfExperience: z.number().nullish(),
	maxYearsOfExperience: z.number().nullish(),
	shouldShowSalary: z.boolean().nullish(),
	salaries: z
		.array(
			z.object({
				salaryType: z.string().nullish(),
				salaryMode: z.string().nullish(),
				minAmount: z.number().nullish(),
				maxAmount: z.number().nullish(),
				CurrencyCode: z.string().nullish(),
			}),
		)
		.nullish(),
	company: z
		.object({
			id: z.string().nullish(),
			name: z.string().nullish(),
			brandName: z.string().nullish(),
		})
		.nullish(),
	city: z.object({ name: z.string().nullish() }).nullish(),
	country: z.object({ code: z.string().nullish() }).nullish(),
	location: Place.extend({
		formattedName: z.string().nullish(),
		parents: z.array(Place).nullish(),
	}).nullish(),
	descriptionJsonString: z.string().nullish(),
});
type GlintsJob = z.infer<typeof GlintsJobSchema>;

const GraphqlErrors = z
	.array(
		z.object({
			message: z.string().catch(""),
			extensions: z.object({ code: z.string() }).partial().nullish(),
		}),
	)
	.nullish();

const SearchResponse = z.object({
	data: z
		.object({
			searchJobsV3: z
				.object({
					hasMore: z.boolean().nullish(),
					jobsInPage: z.array(z.unknown()),
				})
				.nullish(),
		})
		.nullish(),
	errors: GraphqlErrors,
});

const DetailResponse = z.object({
	data: z.object({ getJobById: GlintsJobSchema.nullish() }).nullish(),
	errors: GraphqlErrors,
});

export function jobUrl(id: string): string {
	return `https://glints.com/id/opportunities/jobs/${encodeURIComponent(id)}`;
}

/**
 * Glints redirects this to the company page, whose slug the API does not return.
 * @param id The company id.
 * @returns The company page URL.
 */
export function companyUrl(id: string): string {
	return `https://glints.com/id/companies/${encodeURIComponent(id)}`;
}

function placeAt(job: GlintsJob, level: number) {
	const { location } = job;
	if (!location) return;
	if (location.level === level) return location.name ?? undefined;
	return (
		location.parents?.find((parent) => parent.level === level)?.name ??
		undefined
	);
}

function salary(job: GlintsJob): Salary | undefined {
	if (job.shouldShowSalary === false || !job.salaries?.length) return undefined;
	const entry =
		job.salaries.find((item) => item.salaryType === "BASIC") ?? job.salaries[0];
	const min = amount(entry?.minAmount);
	const max = amount(entry?.maxAmount);
	if (min === undefined && max === undefined) return undefined;
	const currency = nonBlank(entry?.CurrencyCode)?.toUpperCase();
	const period = salaryPeriod(entry?.salaryMode);
	return {
		text: formatSalary(min, max, currency, period),
		min,
		max,
		currency,
		period,
	};
}

/**
 * Maps a Glints job to the shared summary shape.
 * @param job A job from searchJobsV3 or getJobById.
 * @returns The summary, or `undefined` for a job outside Indonesia or without a company.
 */
export function toSummary(job: GlintsJob): JobSummary | undefined {
	const company = job.company?.brandName ?? job.company?.name;
	if (!company) return undefined;
	if (job.country?.code && job.country.code.toUpperCase() !== "ID")
		return undefined;
	// Levels: 1 country, 2 province, 3 city or regency, 4 district.
	const city = placeAt(job, 3) ?? job.city?.name ?? undefined;
	const region = placeAt(job, 2);
	const district =
		(job.location?.level ?? 0) >= 4 ? job.location?.name : undefined;
	const location =
		[district, city, region].filter(Boolean).join(", ") ||
		job.location?.formattedName;
	const companyId = job.company?.id ?? undefined;
	const min = job.minYearsOfExperience ?? undefined;
	const max = job.maxYearsOfExperience ?? undefined;
	return {
		board: "glints",
		id: job.id,
		title: job.title,
		company,
		companyId,
		companyUrl: companyId === undefined ? undefined : companyUrl(companyId),
		url: jobUrl(job.id),
		location: location ?? undefined,
		city,
		region,
		workArrangement: ARRANGEMENT_BY_CODE.get(job.workArrangementOption ?? ""),
		employmentType: job.type
			? (EMPLOYMENT_TYPES.get(job.type) ?? job.type)
			: undefined,
		createdAt: job.createdAt ?? undefined,
		// Glints re-lists open jobs, which moves updatedAt but not createdAt.
		updatedAt: job.updatedAt ?? undefined,
		salary: salary(job),
		experienceYears:
			min === undefined && max === undefined ? undefined : { min, max },
	};
}

function errorCode(errors: z.infer<typeof GraphqlErrors>) {
	return errors?.[0]?.extensions?.code;
}

function graphqlUrl(operation: string) {
	const url = new URL(GRAPHQL_URL);
	url.searchParams.set("op", operation);
	return url;
}

function cookie() {
	// Without a deviceid cookie Glints ignores the search term.
	return { Cookie: `deviceid=${crypto.randomUUID()}` };
}

interface Page {
	readonly hasMore: boolean;
	readonly items: readonly unknown[];
	/** Glints refused the work-arrangement filter, so it applies here. */
	readonly filterHere: boolean;
}

async function searchPage(
	context: BoardContext,
	query: string,
	arrangements: readonly WorkArrangement[],
): Promise<Page> {
	const narrow = arrangements.length > 0 && arrangements.length < 3;
	const body = (filter: boolean) => ({
		operationName: "searchJobsV3",
		variables: {
			data: {
				CountryCode: "ID",
				SearchTerm: query,
				page: 1,
				pageSize: PAGE_SIZE,
				sortBy: "LATEST",
				...(filter
					? {
							workArrangementOptions: arrangements.map(
								(item) => ARRANGEMENTS[item],
							),
						}
					: {}),
			},
		},
		query: SEARCH_QUERY,
	});

	let raw: unknown;
	try {
		raw = await context.http.json(graphqlUrl("searchJobsV3"), {
			label: LABEL,
			body: body(narrow),
			headers: cookie(),
		});
	} catch (error) {
		if (narrow && error instanceof HttpError && error.status === 400) {
			return { ...(await searchPage(context, query, [])), filterHere: true };
		}
		throw error;
	}
	const response = SearchResponse.safeParse(raw);
	if (!response.success) throw new HttpError(LABEL, "invalid");
	const result = response.data.data?.searchJobsV3;
	if (result)
		return {
			hasMore: result.hasMore ?? false,
			items: result.jobsInPage,
			filterHere: false,
		};
	const code = errorCode(response.data.errors);
	const rejected =
		(code !== undefined && REJECTED_INPUT.has(code)) ||
		response.data.errors?.some((error) =>
			/workArrangement/i.test(error.message),
		);
	if (narrow && rejected)
		return { ...(await searchPage(context, query, [])), filterHere: true };
	throw new Error(`${LABEL} search failed${code ? ` (${code})` : ""}`);
}

export const glints: Board = {
	id: "glints",
	label: LABEL,
	createdAt: "created",
	capabilities: {
		detail: true,
		location: false,
		workArrangement: true,
		paging: false,
		maxLimit: PAGE_SIZE,
	},

	async search(params, context) {
		const arrangements = [...new Set(params.workArrangement)];
		const page = await searchPage(context, params.query, arrangements);
		const jobs = page.items
			.map((item) => GlintsJobSchema.safeParse(item))
			.filter(
				(parsed) => parsed.success && (parsed.data.status ?? "OPEN") === "OPEN",
			)
			.map((parsed) => (parsed.success ? toSummary(parsed.data) : undefined))
			.filter((job) => job !== undefined)
			// Glints' search also returns unrelated titles.
			.filter((job) => titleMatches(job.title, params.query))
			.filter(
				(job) =>
					!page.filterHere ||
					arrangements.length === 0 ||
					(job.workArrangement !== undefined &&
						arrangements.includes(job.workArrangement)),
			);
		return {
			board: "glints",
			query: params.query,
			page: 1,
			hasMore: page.hasMore || jobs.length > params.limit,
			jobs: jobs.slice(0, params.limit),
		};
	},

	async get(id, context): Promise<Job | undefined> {
		let raw: unknown;
		try {
			raw = await context.http.json(graphqlUrl("getJobById"), {
				label: LABEL,
				body: {
					operationName: "getJobById",
					variables: { id },
					query: DETAIL_QUERY,
				},
				headers: cookie(),
			});
		} catch (error) {
			// 404 for an unknown id, 400 for one that is not a UUID.
			if (
				error instanceof HttpError &&
				(error.status === 404 || error.status === 400)
			) {
				return undefined;
			}
			throw error;
		}
		const response = DetailResponse.safeParse(raw);
		if (!response.success) throw new HttpError(LABEL, "invalid");
		const job = response.data.data?.getJobById;
		if (!job) {
			const code = errorCode(response.data.errors);
			throw new Error(`${LABEL} job lookup failed${code ? ` (${code})` : ""}`);
		}
		const summary = toSummary(job);
		if (!summary) return undefined;
		let description: string | undefined;
		try {
			description = job.descriptionJsonString
				? draftToHtml(job.descriptionJsonString) || undefined
				: undefined;
		} catch (error) {
			if (!(error instanceof DraftParseError)) throw error;
		}
		return {
			...summary,
			expired: (job.status ?? "OPEN") !== "OPEN",
			description,
		};
	},
};
