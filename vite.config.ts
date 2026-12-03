import oxfmt from "@kekkon-nexus/config/oxfmt";
import oxlint from "@kekkon-nexus/config/oxlint";
import vp from "@kekkon-nexus/config/oxlint/vite-plus";
import { defineConfig } from "vite-plus";

export default defineConfig({
	fmt: { ...oxfmt },
	lint: {
		extends: [oxlint, vp],
		env: {
			builtin: true,
			node: true,
		},
		rules: {
			// Zod schemas nest one call per field, so any response shape goes past the limit.
			"unicorn/max-nested-calls": "off",
			// It reads Zod's `.catch()` fallbacks as promise chains.
			"unicorn/prefer-top-level-await": "off",
		},
		options: {
			typeAware: true,
			typeCheck: true,
		},
	},
	staged: {
		"*": "vp check --fix --no-error-on-unmatched-pattern",
	},

	resolve: {
		tsconfigPaths: true,
	},
});
