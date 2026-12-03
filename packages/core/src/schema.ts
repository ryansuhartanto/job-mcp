import * as z from "zod";

export const BOARD_IDS = [
	"glints",
	"jobstreet",
	"dealls",
	"kalibrr",
	"techinasia",
	"idbigtech",
] as const;
export const BoardIdSchema = z.enum(BOARD_IDS);
export type BoardId = z.infer<typeof BoardIdSchema>;

export const WorkArrangementSchema = z.enum(["remote", "hybrid", "onsite"]);
export type WorkArrangement = z.infer<typeof WorkArrangementSchema>;

export const SalaryPeriodSchema = z.enum([
	"hour",
	"day",
	"week",
	"month",
	"year",
]);
export type SalaryPeriod = z.infer<typeof SalaryPeriodSchema>;

export const SalarySchema = z.object({
	text: z.string().describe("Salary as the board shows it"),
	min: z.number().optional(),
	max: z.number().optional(),
	currency: z.string().optional().describe("ISO 4217 code"),
	period: SalaryPeriodSchema.optional(),
});
export type Salary = z.infer<typeof SalarySchema>;

export const JobSummarySchema = z.object({
	board: BoardIdSchema,
	id: z.string().describe("Pass to get_job with the same board"),
	title: z.string(),
	company: z.string(),
	companyId: z.string().optional(),
	companyUrl: z.url().optional().describe("The company's page on the board"),
	url: z.url(),
	location: z.string().optional(),
	city: z.string().optional(),
	region: z.string().optional().describe("Province"),
	workArrangement: WorkArrangementSchema.optional(),
	employmentType: z.string().optional(),
	createdAt: z.iso.datetime({ offset: true }).optional(),
	updatedAt: z.iso
		.datetime({ offset: true })
		.optional()
		.describe("Last edit or re-listing, when the board reports it"),
	salary: SalarySchema.optional(),
	experienceYears: z
		.object({ min: z.number().optional(), max: z.number().optional() })
		.optional(),
	abstract: z.string().optional(),
});
export type JobSummary = z.infer<typeof JobSummarySchema>;

export const JobSchema = JobSummarySchema.extend({
	expired: z.boolean().describe("Closed or no longer listed"),
	description: z.string().optional().describe("HTML"),
	category: z.string().optional(),
});
export type Job = z.infer<typeof JobSchema>;

export const SearchResultSchema = z.object({
	board: BoardIdSchema,
	query: z.string(),
	page: z.int(),
	total: z.int().optional().describe("Matches across all pages, if known"),
	hasMore: z.boolean(),
	jobs: z.array(JobSummarySchema),
});
export type SearchResult = z.infer<typeof SearchResultSchema>;
