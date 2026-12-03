# AGENTS.md

MCP server that searches Indonesian job boards (Glints, JobStreet) and returns full postings, shipped as a single Bun binary inside `.mcpb` bundles and listed in the MCP Registry as `io.github.ryansuhartanto/job-mcp`. Humans: [README.md](README.md).

## Commands

- `bun ci`: install from the lockfile. This also installs the git hooks.
- `bun vp check`: format check, lint and type-check the whole workspace, warnings included
- `bun run test`: unit tests, offline
- `LIVE_TESTS=1 bun vp test packages/server/src/live.test.ts`: tests against the real sites; needs the network and an installed Chrome
- `bun run bundle [bun-target]`: build the `.mcpb` for this machine or for a Bun target such as `bun-linux-arm64`
- `bun run bump <major|minor|patch|version>`: bump, commit and tag a release. Normally the Release workflow runs it.

The pre-commit hook runs `vp staged`, which checks and fixes the staged files; what it runs is under `staged` in `vite.config.ts`. The commit-msg hook enforces Conventional Commits with gitmoji (`:sparkles: feat(scope): subject`).

The hook only blocks on errors and doesn't show warnings. Run `bun vp check` before committing to see them.

Use `tsrs` instead of `tsc`. It is a Rust port of the TypeScript 7 compiler and takes the same flags.

## Layout

- `packages/core`: the `Board` interface and its `Capabilities`, the Zod schemas every tool returns, the shared HTTP client and helpers. `@job-mcp/core/testing` holds `fakeHttp` for tests.
- `boards/*`: one package per board, each exporting a `Board`. A board that throws `NotImplementedError` keeps its specs in `describe.skip`.
- `packages/server`: the MCP server (`search_jobs`, `get_job`), the environment config, `manifest.json` and `server.json`, and the scripts that bundle and register it.

Each package is a composite TypeScript project referenced from the root `tsconfig.json`, which also covers `scripts/` and `test/`.

## Code

- Inside a package, import with `@/` and no extension. Across packages, import `@job-mcp/*`.
- Import Bun APIs from `"bun"` (`import { write } from "bun"`), not through the `Bun` global.
- Parse every upstream response with a Zod schema. Don't read fields off `unknown` by hand.
- Existing code is not a precedent. Follow these rules and the lint config, not what a nearby file happens to do.

## Boards

- A new board is a package under `boards/`, added to `createBoards` in `packages/server/src/boards.ts` and to the root `tsconfig.json` references.
- The tools read a board's `capabilities`. Never special-case a board in the server. A parameter the board doesn't support must stay a validation error (`packages/server/src/tools.ts`), never silently ignored.
- Every request goes through the shared HTTP client. It sends one request at a time across all boards with a pause between them; don't bypass or parallelize it.
- Errors never carry an upstream response body.
- Endpoints and request shapes may come from [job-ops](https://github.com/pablonification/job-ops); its code may not. It is AGPLv3 with the Commons Clause.

## Facts about the sites

- Every endpoint, header, parameter and response field has a source: a request you actually sent to the live site, or a response recorded from one. job-ops, the handover notes and memory are leads, not sources. JobStreet's documented `/api/jobsearch/v5/search` turned out to be blocked.
- If a site's behaviour can't be confirmed, stop and say what is unknown. Don't guess a field or an error shape and code around it.
- A fixture is a recorded live response, never hand-written. Trim it if needed, but don't invent fields.

What has been confirmed:

- Glints ignores the search term without a `deviceid` cookie. Logged out it serves page 1 only, at most 50 jobs, and its search returns unrelated titles, so results are filtered by `titleMatches`. An unknown job id is HTTP 404, a malformed one 400.
- JobStreet's `/api/jobsearch/v5/search` is blocked by Cloudflare's WAF even from a browser. Search uses `/graphql` (`JobSearchV7`), detail uses `jobDetails`. The server rejects variables a query doesn't declare, so a query and its variables change together. An unknown id returns `{"data":{"jobDetails":null}}`.
- JobStreet needs a `cf_clearance` cookie, earned by stealthcdp's headless Chrome and tied to the user agent that earned it. Requests send `browser.version.userAgent` with `HeadlessChrome/` replaced by `Chrome/`, the same string stealthcdp's `maskHeadless` gives the page.

## Tests

- Tests sit next to the code as `*.test.ts`. Unit tests never touch the network; they use `fakeHttp` and the recorded fixtures under each board's `src/fixtures/`.
- Anything that needs the real sites or Chrome goes in `live.test.ts`, behind `LIVE_TESTS=1`.
- `test/metadata.test.ts` keeps `description`, `keywords`, `author` and `license` of `packages/*` equal to the root's. Change the root, not the test.

## Release

CI runs `vp check` and the tests, and builds every target's `.mcpb`. The Release workflow bumps and tags, and a `v*` tag runs `publish.yaml`: it reruns CI, attests the bundles and attaches them to a draft release, publishes it, then publishes `server.json` to the MCP Registry over GitHub OIDC.

## Gotchas

- Chrome installed by Flatpak can't see stealthcdp's temporary profile. Set `JOB_MCP_CHROME_PROFILE` to a directory inside `~/.var/app/com.google.Chrome/`.
- `tsrs -b` skips a project whose `tsconfig.tsbuildinfo` is current, even with `dist/` deleted. Delete both.
- mcpb leaves `${user_config.x}` in place when a setting has no value and no default, so optional settings in `manifest.json` default to `""`.
- JSON written by `jq` is re-indented by `vp fmt`. Run it before committing.
