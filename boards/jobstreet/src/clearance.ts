import { currentSession, FLATPAK_SESSION, fillSession } from "@/session";

export interface Clearance {
	/** `cf_clearance=…`, for the Cookie header. */
	readonly cookie: string;
	/** Cloudflare ties the cookie to the browser's user agent. */
	readonly userAgent: string;
}

export interface ClearanceProvider {
	get(): Promise<Clearance>;
	/** Drops the cached cookie after Cloudflare challenged it. */
	invalidate(): void;
}

export interface BrowserClearanceOptions {
	readonly url: string;
	readonly executablePath?: string | undefined;
	/** Needed when Chrome runs sandboxed (e.g. Flatpak) and cannot see the default temporary profile. */
	readonly userDataDir?: string | undefined;
	readonly timeoutMs?: number;
}

export class ClearanceError extends Error {
	constructor(message: string, options?: ErrorOptions) {
		super(message, options);
		this.name = "ClearanceError";
	}
}

/**
 * Opens `url` in a headless Chrome driven by stealthcdp and waits for
 * Cloudflare's challenge to set `cf_clearance`. The cookie is reused until
 * invalidated.
 * @param options Where to open the browser and which one to use.
 * @returns A provider that launches Chrome on first use.
 */
export function browserClearance(
	options: BrowserClearanceOptions,
): ClearanceProvider {
	const timeoutMs = options.timeoutMs ?? 30_000;
	let pending: Promise<Clearance> | undefined;

	async function obtain(): Promise<Clearance> {
		const session = currentSession();
		const { Browser } = await import("stealthcdp");
		await using browser = await Browser.launch({
			headless: true,
			maskHeadless: true,
			// MCP hosts may start the server without these, and Flatpak Chrome then fails to start.
			env: session ? fillSession(process.env, FLATPAK_SESSION, session) : {},
			...(options.executablePath
				? { executablePath: options.executablePath }
				: {}),
			...(options.userDataDir
				? { userDataDir: options.userDataDir, transport: "websocket" as const }
				: {}),
		});
		// The same string maskHeadless gives the page; reading it from the page races the challenge's reload.
		const userAgent = browser.version.userAgent.replace(
			"HeadlessChrome/",
			"Chrome/",
		);
		await browser.newTab(options.url);
		const deadline = Date.now() + timeoutMs;
		while (Date.now() < deadline) {
			const cookies = await browser.defaultContext.cookies();
			const cookie = cookies.find((item) => item.name === "cf_clearance");
			if (cookie) return { cookie: `cf_clearance=${cookie.value}`, userAgent };
			await new Promise((resolve) => setTimeout(resolve, 1000));
		}
		throw new ClearanceError(
			`Cloudflare did not clear ${new URL(options.url).host} within ${timeoutMs / 1000} s`,
		);
	}

	return {
		get() {
			pending ??= obtain().catch((error: unknown) => {
				pending = undefined;
				throw error instanceof ClearanceError
					? error
					: new ClearanceError("Could not start Chrome to pass Cloudflare", {
							cause: error,
						});
			});
			return pending;
		},
		invalidate() {
			pending = undefined;
		},
	};
}
