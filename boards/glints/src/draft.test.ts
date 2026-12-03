import { describe, expect, it } from "vite-plus/test";

import { DraftParseError, draftToHtml } from "@/draft";

function draft(blocks: object[], entityMap: object = {}) {
	return JSON.stringify({ blocks, entityMap });
}

describe("draftToHtml", () => {
	it("renders paragraphs and headings, dropping blank blocks", () => {
		const html = draftToHtml(
			draft([
				{ text: "Role", type: "header-two" },
				{ text: "  ", type: "unstyled" },
				{ text: "Build things", type: "unstyled" },
				{ text: "Something", type: "atomic" },
			]),
		);

		expect(html).toBe("<h2>Role</h2><p>Build things</p><p>Something</p>");
	});

	it("nests lists by depth and switches list type", () => {
		const html = draftToHtml(
			draft([
				{ text: "a", type: "unordered-list-item", depth: 0 },
				{ text: "a1", type: "unordered-list-item", depth: 1 },
				{ text: "b", type: "unordered-list-item", depth: 0 },
				{ text: "one", type: "ordered-list-item", depth: 0 },
				{ text: "after", type: "unstyled" },
			]),
		);

		expect(html).toBe(
			"<ul><li>a<ul><li>a1</li></ul></li><li>b</li></ul><ol><li>one</li></ol><p>after</p>",
		);
	});

	it("applies inline styles by code point, so emoji before a range do not shift it", () => {
		const html = draftToHtml(
			draft([
				{
					text: "🚀 Bold rest",
					type: "unstyled",
					inlineStyleRanges: [{ offset: 2, length: 4, style: "BOLD" }],
				},
			]),
		);

		expect(html).toBe("<p>🚀 <strong>Bold</strong> rest</p>");
	});

	it("links http(s) and mailto URLs and drops other schemes", () => {
		const html = draftToHtml(
			draft(
				[
					{
						text: "apply here or there",
						type: "unstyled",
						entityRanges: [
							{ offset: 6, length: 4, key: 0 },
							{ offset: 14, length: 5, key: 1 },
						],
					},
				],
				{
					0: { type: "LINK", data: { url: "https://example.com/?a=1&b=2" } },
					1: { type: "LINK", data: { url: "javascript:alert(1)" } },
				},
			),
		);

		expect(html).toBe(
			'<p>apply <a href="https://example.com/?a=1&amp;b=2">here</a> or there</p>',
		);
	});

	it("escapes HTML in text", () => {
		expect(draftToHtml(draft([{ text: "<b>&", type: "unstyled" }]))).toBe(
			"<p>&lt;b&gt;&amp;</p>",
		);
	});

	it("rejects text that is not Draft.js JSON", () => {
		expect(() => draftToHtml("not json")).toThrow(DraftParseError);
		expect(() => draftToHtml('{"blocks":"x"}')).toThrow(DraftParseError);
	});
});
