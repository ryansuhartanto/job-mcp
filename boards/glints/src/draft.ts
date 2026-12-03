import * as z from "zod";

const Range = z.object({ offset: z.int(), length: z.int() });

const RawDraft = z.object({
	blocks: z.array(
		z.object({
			text: z.string().catch(""),
			type: z.string().catch("unstyled"),
			depth: z.int().nonnegative().catch(0),
			inlineStyleRanges: z.array(Range.extend({ style: z.string() })).catch([]),
			entityRanges: z
				.array(Range.extend({ key: z.union([z.int(), z.string()]) }))
				.catch([]),
		}),
	),
	entityMap: z
		.record(
			z.string(),
			z.object({
				type: z.string(),
				data: z
					.object({ url: z.string().optional(), href: z.string().optional() })
					.catch({}),
			}),
		)
		.catch({}),
});

export class DraftParseError extends Error {
	constructor() {
		super("Glints description is not Draft.js JSON");
		this.name = "DraftParseError";
	}
}

const BLOCK_TAGS = new Map([
	["unstyled", "p"],
	["paragraph", "p"],
	["header-one", "h1"],
	["header-two", "h2"],
	["header-three", "h3"],
	["header-four", "h4"],
	["header-five", "h5"],
	["header-six", "h6"],
	["blockquote", "blockquote"],
	["code-block", "pre"],
]);
const LIST_TAGS = new Map([
	["unordered-list-item", "ul"],
	["ordered-list-item", "ol"],
]);
const STYLE_TAGS = new Map([
	["BOLD", "strong"],
	["ITALIC", "em"],
	["UNDERLINE", "u"],
	["STRIKETHROUGH", "s"],
	["CODE", "code"],
]);

function escape(text: string) {
	return text
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

function safeUrl(raw: string | undefined) {
	if (!raw) return;
	try {
		const url = new URL(raw);
		return ["http:", "https:", "mailto:"].includes(url.protocol)
			? url.href
			: undefined;
	} catch {
		return;
	}
}

type Block = z.infer<typeof RawDraft>["blocks"][number];

function inline(block: Block, entities: z.infer<typeof RawDraft>["entityMap"]) {
	// Draft.js offsets count code points, not UTF-16 units.
	const chars = block.text.match(/./gsu) ?? [];
	const styles = chars.map(() => new Set<string>());
	const links: (string | undefined)[] = chars.map(() => undefined);
	const span = ({ offset, length }: z.infer<typeof Range>) =>
		[Math.max(0, offset), Math.min(chars.length, offset + length)] as const;

	for (const range of block.inlineStyleRanges) {
		const tag = STYLE_TAGS.get(range.style);
		if (!tag) continue;
		const [start, end] = span(range);
		for (let index = start; index < end; index += 1) styles[index]?.add(tag);
	}
	for (const range of block.entityRanges) {
		const entity = Object.hasOwn(entities, String(range.key))
			? entities[String(range.key)]
			: undefined;
		if (entity?.type.toUpperCase() !== "LINK") continue;
		const url = safeUrl(entity.data.url ?? entity.data.href);
		if (!url) continue;
		const [start, end] = span(range);
		for (let index = start; index < end; index += 1) links[index] = url;
	}

	let html = "";
	let start = 0;
	const key = (index: number) =>
		`${links[index]}|${[...(styles[index] ?? [])].toSorted().join(",")}`;
	for (let index = 1; index <= chars.length; index += 1) {
		if (index < chars.length && key(index) === key(start)) continue;
		let run = escape(chars.slice(start, index).join("")).replaceAll(
			"\n",
			"<br>",
		);
		for (const tag of STYLE_TAGS.values()) {
			if (styles[start]?.has(tag)) run = `<${tag}>${run}</${tag}>`;
		}
		const link = links[start];
		if (link) run = `<a href="${escape(link)}">${run}</a>`;
		html += run;
		start = index;
	}
	return html;
}

/**
 * Converts Glints' `descriptionJsonString` (Draft.js raw content) to HTML.
 * Unknown block types become paragraphs; blank blocks are dropped.
 * @param json The raw Draft.js content as a JSON string.
 * @returns The description as HTML.
 * @throws {DraftParseError} When `json` is not Draft.js content.
 */
export function draftToHtml(json: string): string {
	let parsed: unknown;
	try {
		parsed = JSON.parse(json);
	} catch {
		throw new DraftParseError();
	}
	const result = RawDraft.safeParse(parsed);
	if (!result.success) throw new DraftParseError();
	const { blocks, entityMap } = result.data;

	const out: string[] = [];
	const open: string[] = [];
	const closeTo = (depth: number) => {
		while (open.length > depth) out.push(`</li></${open.pop()}>`);
	};

	for (const block of blocks) {
		const html = inline(block, entityMap);
		const list = LIST_TAGS.get(block.type);
		if (!list) {
			closeTo(0);
			if (html.trim()) {
				const tag = BLOCK_TAGS.get(block.type) ?? "p";
				out.push(`<${tag}>${html}</${tag}>`);
			}
			continue;
		}
		if (!html.trim()) continue;
		const depth = Math.min(block.depth, open.length);
		closeTo(depth + 1);
		if (open.length === depth + 1 && open[depth] !== list) closeTo(depth);
		if (open.length === depth + 1) out.push(`</li><li>${html}`);
		else {
			out.push(`<${list}><li>${html}`);
			open.push(list);
		}
	}
	closeTo(0);
	return out.join("");
}
