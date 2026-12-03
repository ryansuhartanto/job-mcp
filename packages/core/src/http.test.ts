import { describe, expect, it } from "vite-plus/test";

import { createHttpClient, HttpError, USER_AGENT } from "@/http";

function respond(body: string, init: ResponseInit = {}) {
	return new Response(body, init);
}

describe("createHttpClient", () => {
	it("sends one request at a time, pausing before every request after the first", async () => {
		const events: string[] = [];
		const http = createHttpClient({
			sleep: (ms) => {
				events.push(`sleep ${ms}`);
				return Promise.resolve();
			},
			fetch: async (url: URL | string) => {
				events.push(`start ${url}`);
				await Promise.resolve();
				events.push(`end ${url}`);
				return respond("{}");
			},
		});

		await Promise.all([
			http.json("https://a.test/", { label: "A" }),
			http.json("https://b.test/", { label: "B" }),
			http.json("https://c.test/", { label: "C" }),
		]);

		expect(events).toEqual([
			"start https://a.test/",
			"end https://a.test/",
			"sleep 1500",
			"start https://b.test/",
			"end https://b.test/",
			"sleep 1500",
			"start https://c.test/",
			"end https://c.test/",
		]);
	});

	it("sends a browser user agent and JSON bodies, letting per-request headers override", async () => {
		const seen: RequestInit[] = [];
		const http = createHttpClient({
			fetch: (_url: URL | string, init: RequestInit) => {
				seen.push(init);
				return Promise.resolve(respond("{}"));
			},
		});

		await http.json("https://a.test/", { label: "A", body: { q: 1 } });
		await http.json("https://a.test/", {
			label: "A",
			headers: { "User-Agent": "Other" },
		});

		expect(seen[0]).toMatchObject({
			method: "POST",
			body: '{"q":1}',
			headers: {
				"User-Agent": USER_AGENT,
				"Content-Type": "application/json",
				"Accept": "application/json",
			},
		});
		expect(seen[1]).toMatchObject({
			method: "GET",
			headers: { "User-Agent": "Other" },
		});
	});

	it("reports a failed status without the response body", async () => {
		const http = createHttpClient({
			fetch: () =>
				Promise.resolve(respond("secret upstream detail", { status: 503 })),
		});

		const error = await http
			.json("https://a.test/", { label: "A" })
			.catch((error: unknown) => error);

		expect(error).toBeInstanceOf(HttpError);
		expect(error).toMatchObject({
			kind: "status",
			status: 503,
			message: "A request failed with status 503",
		});
	});

	it("fails on a body over the size cap instead of reading it whole", async () => {
		const http = createHttpClient({
			maxBytes: 4,
			fetch: () => Promise.resolve(respond("12345")),
		});

		await expect(
			http.text("https://a.test/", { label: "A" }),
		).rejects.toMatchObject({ kind: "too-large" });
	});

	it("fails on a body that is not JSON", async () => {
		const http = createHttpClient({
			fetch: () => Promise.resolve(respond("<html>")),
		});

		await expect(
			http.json("https://a.test/", { label: "A" }),
		).rejects.toMatchObject({ kind: "invalid" });
	});

	it("keeps the queue going after a failed request", async () => {
		let count = 0;
		const http = createHttpClient({
			sleep: () => Promise.resolve(),
			fetch: () => {
				count += 1;
				if (count === 1) return Promise.reject(new TypeError("fetch failed"));
				return Promise.resolve(respond('{"ok":true}'));
			},
		});

		await expect(
			http.json("https://a.test/", { label: "A" }),
		).rejects.toMatchObject({ kind: "network" });
		await expect(http.json("https://a.test/", { label: "A" })).resolves.toEqual(
			{ ok: true },
		);
	});
});
