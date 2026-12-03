import { type Board, NotImplementedError } from "@job-mcp/core";

export const SEARCH_URL = "https://api.sejutacita.id/v1/explore-job/job";
export const DETAIL_URL = "https://api.sejutacita.id/v1/job-portal/job/slug/";
export const JOB_URL = "https://dealls.com/loker/";

export const dealls: Board = {
	id: "dealls",
	label: "Dealls",
	capabilities: {
		detail: true,
		location: false,
		workArrangement: false,
		paging: true,
		maxLimit: 20,
	},
	search() {
		throw new NotImplementedError("dealls");
	},
	get() {
		throw new NotImplementedError("dealls");
	},
};
