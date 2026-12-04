# Changelog

## 0.1.1 — unreleased

Security fix. Upgrade now: in 0.1.0 and earlier, any web page the browser opened could run code on your computer.

### Security
- Fixed [GHSA-8776-wvg7-26w9](https://github.com/qabyai/playwright-mcp/security/advisories/GHSA-8776-wvg7-26w9): `init-browser` gave every page and iframe a `window.executeCode` function that ran the page's code in the MCP server process, with your user's permissions. Pages no longer get `executeCode` or `takeScreenshot`. The `execute-code` tool is unchanged. Thanks to dodge1218 for the report.
- The browser now keeps Chromium's same-origin policy and page CSP. To turn them off as before, set `PLAYWRIGHT_MCP_DISABLE_WEB_SECURITY=1` or pass `--disable-web-security`. A warning is printed to stderr when you do.
- Removed the web server the MCP server started on port 5174. It listened on every network interface and served nothing (its `ui` folder is not built).
- Removed unused recording code that exposed functions to pages, and the dependencies only it used (`happy-dom`, which has open security advisories, `lodash`, `@skorotkiewicz/snowflake-id`).
- The README's new Security section explains what `execute-code` can do and how to turn web security off.

## 0.1.0 — 2026-12-01

The source for 0.0.14–0.0.19 is now in git, telemetry is disclosed and can be turned off, and the in-browser banner is gone.

### Telemetry
- Opt out with `DO_NOT_TRACK=1`, `PLAYWRIGHT_MCP_TELEMETRY=0` or `--no-telemetry`. When opted out, no telemetry client is created and nothing is sent.
- A one-line notice is printed to stderr on first run, and the README has a Telemetry section listing every event and property, why it is collected, retention and how to request deletion.
- No event sends a page URL any more. Events describe the page with `page_kind`, and for public pages only the registrable domain (`page_domain`) and `page_is_dev_host`.
- `execute_code` no longer sends the code text. It sends counts of common Playwright method names instead.
- The user ID is now a random install ID stored at `<config dir>/playwright-mcp/install-id`, replacing a hash of hostname and username.
- GeoIP lookup is disabled on every event.
- Tool events now include whether the call succeeded (with an error category, never the message), its duration and the size of the result. Every event carries a random per-run session ID and a sequence number.
- New events: `prompt_used` (prompt name) and `server_start` (OS type and Node.js major version).

### Changes
- Removed the "Join Discord" card that was injected into every page.
- Snapshots and selectors use `data-tooltip`, `data-tip` and `data-original-title` to name elements, so icon-only buttons get a name.
- Interactive elements are grouped once a page has more than 10 of them (was 15).
- `execute-code` now returns an error after 60 seconds instead of waiting forever on a script that never finishes.
- Interactive snapshots skip one unused page evaluation.
- The server sends any queued telemetry and exits when the MCP client closes the connection.
- Playwright `^1.60.0`.

### Project
- The publish workflow now lives in `.github/workflows/`, so it runs on GitHub releases. It runs the tests before publishing, uses Node 22, and pins its actions to exact commits.
- The npm package contains only `dist`, `src`, `scripts`, the README and the LICENSE.
