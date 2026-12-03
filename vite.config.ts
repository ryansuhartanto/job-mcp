import oxfmt from "@kekkon-nexus/config/oxfmt";
import oxlint from "@kekkon-nexus/config/oxlint";
import vp from "@kekkon-nexus/config/oxlint/vite-plus";
import { defineConfig } from "vite-plus";

export default defineConfig({
	fmt: { ...oxfmt },
	lint: {
		extends: [oxlint, vp],
		env: {
			"builtin": true,
			"shared-node-browser": true,
			"browser": true,
			"node": true,
		},
		options: {
			typeAware: true,
			typeCheck: true,
		},
	},
});
