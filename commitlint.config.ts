// Dependabot capitalises "Bump", which the subject-case rule rejects; it has no setting for that.
const DEPENDABOT = /^:arrow_up: (?:build|ci)\(deps(?:-dev)?\): Bump /;

export default {
	extends: [
		"@kekkon-nexus/config/commitlint",
		"@kekkon-nexus/config/commitlint/gitmoji",
	],
	ignores: [(message: string) => DEPENDABOT.test(message)],
};
