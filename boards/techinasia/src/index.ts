import { type Board, NotImplementedError } from "@job-mcp/core";

export const SEARCH_URL = "https://www.techinasia.com/api/2.0/job-postings";
export const JOB_URL = "https://www.techinasia.com/jobs/";

export const techinasia: Board = {
	id: "techinasia",
	label: "Tech in Asia",
	capabilities: {
		detail: false,
		location: false,
		workArrangement: false,
		paging: true,
		maxLimit: 20,
	},
	search() {
		throw new NotImplementedError("techinasia");
	},
	get() {
		throw new NotImplementedError("techinasia");
	},
};
