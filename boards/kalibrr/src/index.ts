import { type Board, NotImplementedError } from "@job-mcp/core";

export const SEARCH_URL = "https://www.kalibrr.com/kjs/job_board/search";
export const JOB_URL = "https://www.kalibrr.com/c/";

export const kalibrr: Board = {
	id: "kalibrr",
	label: "Kalibrr",
	capabilities: {
		detail: false,
		location: true,
		workArrangement: false,
		paging: true,
		maxLimit: 20,
	},
	search() {
		throw new NotImplementedError("kalibrr");
	},
	get() {
		throw new NotImplementedError("kalibrr");
	},
};
