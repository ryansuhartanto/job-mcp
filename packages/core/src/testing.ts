import type { HttpClient, RequestOptions } from "@/http";

export interface Call {
	readonly url: string;
	readonly options: RequestOptions;
}

/**
 * An `HttpClient` that answers each request with the next response in order.
 * @param responses Bodies to return; an `Error` rejects that request instead.
 * @returns The client, with every request it received in `calls`.
 */
export function fakeHttp(
	...responses: unknown[]
): HttpClient & { calls: Call[] } {
	const calls: Call[] = [];
	const next = (url: URL | string, options: RequestOptions) => {
		calls.push({ url: String(url), options });
		if (responses.length === 0) {
			return Promise.reject(new Error(`Unexpected request to ${String(url)}`));
		}
		const response = responses.shift();
		return response instanceof Error
			? Promise.reject(response)
			: Promise.resolve(response);
	};
	return {
		calls,
		json: next,
		text: async (url, options) => String(await next(url, options)),
	};
}
