# job-mcp

[![GitHub Release][release-img]][release-url]
[![CI][ci-img]][ci-url]

Job hunting from your MCP client. It searches Indonesian job boards and reads the full postings, so your agent can do the scrolling for you.

<!-- mcp-name: io.github.ryansuhartanto/job-mcp -->

## Features

- Two tools, `search_jobs` and `get_job`, same shape for every board
- Each board says what it supports - ask for a filter it doesn't have and you get an error, not a quietly ignored parameter
- Polite by default: one request at a time across all boards, with a pause in between
- No login needed on any board
- One binary in an `.mcpb` bundle, no Node.js needed

## Boards

| Board                                                          | Location | Work arrangement | Pages | Limit |
| -------------------------------------------------------------- | -------- | ---------------- | ----- | ----- |
| [Glints](https://glints.com/id) (`glints`)                     | -        | yes              | first | 50    |
| [JobStreet](https://id.jobstreet.com) (`jobstreet`)            | yes      | yes              | all   | 100   |
| [Dealls](https://dealls.com) (`dealls`)                        | TODO     | TODO             | TODO  | TODO  |
| [Kalibrr](https://www.kalibrr.com) (`kalibrr`)                 | TODO     | TODO             | TODO  | TODO  |
| [Tech in Asia](https://www.techinasia.com/jobs) (`techinasia`) | TODO     | TODO             | TODO  | TODO  |
| Indonesian big tech careers (`idbigtech`)                      | TODO     | TODO             | TODO  | TODO  |

Glints and JobStreet return the full posting through `get_job`. Glints only serves the first page when you're logged out, so that's all you get there.

For JobStreet you need Chrome, Chromium or Edge installed. JobStreet sits behind Cloudflare, so the server opens the browser headless once to pass the "Just a moment..." check, then reuses the cookie. Not pretty, but it works.

## Get Started

Grab the `.mcpb` for your platform from the [releases](https://github.com/ryansuhartanto/job-mcp/releases) and open it with an MCP host that installs bundles, like Claude Desktop. It's also in the [MCP Registry](https://registry.modelcontextprotocol.io) as `io.github.ryansuhartanto/job-mcp`.

### Settings

| Setting                  | Environment variable     |                                                                 |
| ------------------------ | ------------------------ | --------------------------------------------------------------- |
| Glints                   | `JOB_MCP_GLINTS`         | `false` or `0` turns the board off                              |
| JobStreet                | `JOB_MCP_JOBSTREET`      | `false` or `0` turns the board off                              |
| Chrome executable        | `CHROME_PATH`            | browser for JobStreet, detected when empty                      |
| Chrome profile directory | `JOB_MCP_CHROME_PROFILE` | needed when the browser is sandboxed, e.g. installed by Flatpak |

## Tools

### `search_jobs`

| Parameter         |                                         |
| ----------------- | --------------------------------------- |
| `board`           | `glints` or `jobstreet`                 |
| `query`           | job title or skill                      |
| `location`        | city or region, JobStreet only          |
| `workArrangement` | any of `remote`, `hybrid`, `onsite`     |
| `page`            | JobStreet only; Glints serves one page  |
| `limit`           | up to 50 on Glints and 100 on JobStreet |

Gives you job summaries, each with an `id` for `get_job`.

### `get_job`

Takes the `board` and `id` from `search_jobs` and gives you the full posting, description included (as HTML).

## Development

```sh
bun install
bun vp check
bun run test
bun run bundle # for this machine, or pass a bun target like bun-linux-arm64
```

`LIVE_TESTS=1 bun vp test packages/server/src/live.test.ts` runs the tests that hit the real sites and launch Chrome. They're off by default, because nobody wants CI to depend on Cloudflare's mood.

## License

[MIT](./LICENSE) License © Ryan Suhartanto

<!-- Badges -->

[release-img]: https://img.shields.io/github/v/release/ryansuhartanto/job-mcp
[release-url]: https://github.com/ryansuhartanto/job-mcp/releases/latest
[ci-img]: https://github.com/ryansuhartanto/job-mcp/actions/workflows/ci.yaml/badge.svg
[ci-url]: https://github.com/ryansuhartanto/job-mcp/actions/workflows/ci.yaml
