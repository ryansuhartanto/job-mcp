function text(value: unknown): string {
	switch (typeof value) {
		case "string": {
			return value;
		}
		case "number":
		case "boolean":
		case "bigint": {
			return String(value);
		}
		case "object": {
			return JSON.stringify(value);
		}
		default: {
			return typeof value;
		}
	}
}

/**
 * Describes an error for a tool result, following its `cause` chain so a
 * wrapper such as "Could not start Chrome" still shows what went wrong.
 * @param error What a tool call threw.
 * @returns Each message on its own line, outermost first.
 */
export function describeError(error: unknown): string {
	const lines: string[] = [];
	let current = error;
	while (current instanceof Error) {
		lines.push(current.message);
		current = current.cause;
	}
	if (current !== undefined) lines.push(text(current));
	return lines
		.map((line, index) => (index === 0 ? line : `Caused by: ${line}`))
		.join("\n");
}
