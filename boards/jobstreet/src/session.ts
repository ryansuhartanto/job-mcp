import { existsSync } from "node:fs";

export type Env = Readonly<Record<string, string | undefined>>;

/** What a variable may look at to derive its value. */
export interface SessionContext {
	readonly uid: number;
	readonly exists: (path: string) => boolean;
}

/** A session variable a child process may need, and how to derive it when the parent's environment lacks it. */
export interface SessionVariable {
	readonly name: string;
	/**
	 * Derives the value from the variables known so far.
	 * @param env The parent's environment plus the variables filled before this one.
	 * @param context The user and a file check.
	 * @returns The value, or `undefined` when it can't be derived.
	 */
	derive(env: Env, context: SessionContext): string | undefined;
}

/** The systemd per-user runtime directory, `/run/user/<uid>`. */
export const XDG_RUNTIME_DIR: SessionVariable = {
	name: "XDG_RUNTIME_DIR",
	derive: (_env, { uid, exists }) => {
		const dir = `/run/user/${uid}`;
		return exists(dir) ? dir : undefined;
	},
};

/** The session bus socket inside the runtime directory. */
export const DBUS_SESSION_BUS_ADDRESS: SessionVariable = {
	name: "DBUS_SESSION_BUS_ADDRESS",
	derive: (env, { exists }) => {
		const dir = env["XDG_RUNTIME_DIR"];
		if (dir === undefined) return;
		const socket = `${dir}/bus`;
		return exists(socket) ? `unix:path=${socket}` : undefined;
	},
};

/**
 * What `flatpak run` needs to reach the portal over the session D-Bus. In
 * order: a later variable is derived from the ones before it.
 */
export const FLATPAK_SESSION: readonly SessionVariable[] = [
	XDG_RUNTIME_DIR,
	DBUS_SESSION_BUS_ADDRESS,
];

/**
 * Derives the variables `env` lacks, in order, so each can use the ones
 * filled before it.
 * @param env The parent's environment.
 * @param variables The variables to fill, in dependency order.
 * @param context The user and a file check.
 * @returns Only the variables that were missing and could be derived.
 */
export function fillSession(
	env: Env,
	variables: readonly SessionVariable[],
	context: SessionContext,
): Record<string, string> {
	const known: Record<string, string | undefined> = { ...env };
	const filled: Record<string, string> = {};
	for (const variable of variables) {
		if (known[variable.name] !== undefined) continue;
		const value = variable.derive(known, context);
		if (value === undefined) continue;
		known[variable.name] = value;
		filled[variable.name] = value;
	}
	return filled;
}

/**
 * The current user's session context.
 * @returns The context on Linux, where the per-user runtime directory exists; `undefined` elsewhere.
 */
export function currentSession(): SessionContext | undefined {
	const uid = process.getuid?.();
	if (process.platform !== "linux" || uid === undefined) return;
	return { uid, exists: existsSync };
}
