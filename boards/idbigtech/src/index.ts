import { type Board, NotImplementedError } from "@job-mcp/core";

/** One career API per company. */
export const COMPANIES = {
	xendit: "https://boards-api.greenhouse.io/v1/boards/xendit/jobs?content=true",
	goto: "https://api.lever.co/v0/postings/GoToGroup",
	grab: "https://api.smartrecruiters.com/v1/companies/grab/postings",
	tiket:
		"https://tiketdotcom.wd3.myworkdayjobs.com/wday/cxs/tiketdotcom/Tiket_Careers/jobs",
	blibli: "https://careers.blibli.com/ext/api/job/search",
	tiktok:
		"https://api.lifeattiktok.com/api/v1/public/supplier/search/job/posts",
	shopee: "https://ats.workatsea.com/ats/api/v1/user/job/list/",
	traveloka: "https://careers.traveloka.com/api/career/jobs/search",
} as const;

export const idbigtech: Board = {
	id: "idbigtech",
	label: "Indonesian big tech careers",
	capabilities: {
		detail: true,
		location: false,
		workArrangement: false,
		paging: false,
		maxLimit: 50,
	},
	search() {
		throw new NotImplementedError("idbigtech");
	},
	get() {
		throw new NotImplementedError("idbigtech");
	},
};
