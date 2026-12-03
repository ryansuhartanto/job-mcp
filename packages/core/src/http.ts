export const USER_AGENT =
	"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

const DELAY_MS = 1500;
const TIMEOUT_MS = 20_000;
const MAX_BYTES = 8 * 1024 * 1024;

/** Upstream bodies are never part of the message, only what went wrong. */
export class HttpError extends Error {
	readonly kind: "timeout" | "network" | "status" | "too-large" | "invalid";
	readonly status: number | undefined;

	constructor(label: string, kind: HttpError["kind"], status?: number) {
		super(
			{
				"timeout": `${label} request timed out`,
				"network": `${label} request failed (network error)`,
				"status": `${label} request failed with status ${status}`,
				"too-large": `${label} response was too large`,
				"invalid": `${label} returned an invalid response`,
			}[kind],
		);
		this.name = "HttpError";
		this.kind = kind;
		this.status = status;
	}
}

export interface RequestOptions {
	readonly label: string;
	readonly method?: "GET" | "POST";
	readonly body?: unknown;
	readonly headers?: Readonly<Record<string, string>>;
	readonly accept?: string;
}

export interface HttpClient {
	json(url: URL | string, options: RequestOptions): Promise<unknown>;
	text(url: URL | string, options: RequestOptions): Promise<string>;
}

export interface HttpClientOptions {
	readonly fetch?: (url: URL | string, init: RequestInit) => Promise<Response>;
	readonly sleep?: (ms: number) => Promise<void>;
	readonly delayMs?: number;
	readonly timeoutMs?: number;
	readonly maxBytes?: number;
}

async function readCapped(response: Response, maxBytes: number, label: string) {
	if (Number(response.headers.get("content-length")) > maxBytes) {
		throw new HttpError(label, "too-large");
	}
	if (!response.body) return "";
	const decoder = new TextDecoder();
	let size = 0;
	let text = "";
	for await (const chunk of response.body) {
		size += chunk.byteLength;
		if (size > maxBytes) throw new HttpError(label, "too-large");
		text += decoder.decode(chunk, { stream: true });
	}
	return text + decoder.decode();
}

/**
 * One request at a time across every board, with a pause before each one
 * after the first, whatever the host.
 * @param options Overrides for tests and limits.
 * @returns The client every board shares.
 */
export function createHttpClient(options: HttpClientOptions = {}): HttpClient {
	const fetchImpl = options.fetch ?? fetch;
	const sleep =
		options.sleep ??
		((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
	const delayMs = options.delayMs ?? DELAY_MS;
	const timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
	const maxBytes = options.maxBytes ?? MAX_BYTES;
	let queue: Promise<unknown> = Promise.resolve();
	let sent = 0;

	async function send(
		url: URL | string,
		request: RequestOptions,
		accept: string,
	) {
		if (sent > 0) await sleep(delayMs);
		sent += 1;
		const { label, body } = request;
		let response: Response;
		try {
			response = await fetchImpl(url, {
				method: request.method ?? (body === undefined ? "GET" : "POST"),
				headers: {
					"Accept": accept,
					"Accept-Language": "en-US,en;q=0.9,id;q=0.8",
					"User-Agent": USER_AGENT,
					...(body === undefined ? {} : { "Content-Type": "application/json" }),
					...request.headers,
				},
				...(body === undefined ? {} : { body: JSON.stringify(body) }),
				signal: AbortSignal.timeout(timeoutMs),
			});
		} catch (error) {
			const timedOut = error instanceof Error && error.name === "TimeoutError";
			throw new HttpError(label, timedOut ? "timeout" : "network");
		}
		if (!response.ok) {
			await response.body?.cancel();
			throw new HttpError(label, "status", response.status);
		}
		return readCapped(response, maxBytes, label);
	}

	function enqueue(url: URL | string, request: RequestOptions, accept: string) {
		const result = queue.then(() => send(url, request, accept));
		queue = result.catch(() => undefined);
		return result;
	}

	return {
		async json(url, request) {
			const text = await enqueue(
				url,
				request,
				request.accept ?? "application/json",
			);
			try {
				return JSON.parse(text) as unknown;
			} catch {
				throw new HttpError(request.label, "invalid");
			}
		},
		text(url, request) {
			return enqueue(
				url,
				request,
				request.accept ?? "text/html,application/xhtml+xml",
			);
		},
	};
}
