import type { HttpClient } from "@/http";
import type { BoardId, Job, SearchResult, WorkArrangement } from "@/schema";

export interface Capabilities {
	/** `get_job` can return the full posting. */
	readonly detail: boolean;
	/** Search narrows to a city or region. */
	readonly location: boolean;
	/** Search narrows to remote, hybrid or onsite. */
	readonly workArrangement: boolean;
	/** Pages past the first can be fetched. */
	readonly paging: boolean;
	/** Most jobs one search call returns. */
	readonly maxLimit: number;
}

export interface SearchParams {
	readonly query: string;
	readonly location?: string | undefined;
	readonly workArrangement?: readonly WorkArrangement[] | undefined;
	readonly page: number;
	readonly limit: number;
}

export interface BoardContext {
	readonly http: HttpClient;
}

export interface Board {
	readonly id: BoardId;
	readonly label: string;
	readonly capabilities: Capabilities;
	/**
	 * What a job's `createdAt` holds: when the posting was created, or when
	 * the ad went live. Left out until confirmed against the live site.
	 */
	readonly createdAt?: "created" | "listed";
	search(params: SearchParams, context: BoardContext): Promise<SearchResult>;
	/** `undefined` when the board has no job with this id. */
	get(id: string, context: BoardContext): Promise<Job | undefined>;
}

export class NotImplementedError extends Error {
	constructor(board: BoardId) {
		super(`${board} is not implemented yet`);
		this.name = "NotImplementedError";
	}
}
