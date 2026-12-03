import { describe, expect, it } from "vite-plus/test";

import {
	DBUS_SESSION_BUS_ADDRESS,
	FLATPAK_SESSION,
	fillSession,
	type SessionVariable,
	XDG_RUNTIME_DIR,
} from "@/session";

const context = {
	uid: 1000,
	exists: (path: string) =>
		["/run/user/1000", "/run/user/1000/bus", "/custom/bus"].includes(path),
};

describe("fillSession", () => {
	it("derives in order, so a later variable uses one filled before it", () => {
		expect(fillSession({}, FLATPAK_SESSION, context)).toEqual({
			XDG_RUNTIME_DIR: "/run/user/1000",
			DBUS_SESSION_BUS_ADDRESS: "unix:path=/run/user/1000/bus",
		});
	});

	it("keeps what the environment already has and derives from it", () => {
		expect(
			fillSession({ XDG_RUNTIME_DIR: "/custom" }, FLATPAK_SESSION, context),
		).toEqual({
			DBUS_SESSION_BUS_ADDRESS: "unix:path=/custom/bus",
		});
		expect(
			fillSession(
				{ XDG_RUNTIME_DIR: "/run/user/1000", DBUS_SESSION_BUS_ADDRESS: "x" },
				FLATPAK_SESSION,
				context,
			),
		).toEqual({});
	});

	it("leaves out a variable that can't be derived", () => {
		expect(
			fillSession({}, FLATPAK_SESSION, { uid: 1000, exists: () => false }),
		).toEqual({});
	});

	it("takes any list of variables", () => {
		const greeting: SessionVariable = {
			name: "GREETING",
			derive: (env) => `hi ${env["USER"]}`,
		};

		expect(fillSession({ USER: "ryan" }, [greeting], context)).toEqual({
			GREETING: "hi ryan",
		});
	});
});

describe("XDG_RUNTIME_DIR", () => {
	it("is /run/user/<uid> when it exists", () => {
		expect(XDG_RUNTIME_DIR.derive({}, context)).toBe("/run/user/1000");
		expect(
			XDG_RUNTIME_DIR.derive({}, { uid: 1001, exists: context.exists }),
		).toBeUndefined();
	});
});

describe("DBUS_SESSION_BUS_ADDRESS", () => {
	it("is the bus socket in the runtime directory when it exists", () => {
		expect(
			DBUS_SESSION_BUS_ADDRESS.derive(
				{ XDG_RUNTIME_DIR: "/run/user/1000" },
				context,
			),
		).toBe("unix:path=/run/user/1000/bus");
		expect(DBUS_SESSION_BUS_ADDRESS.derive({}, context)).toBeUndefined();
	});
});
