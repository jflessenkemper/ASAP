# Agent Tooling Status

## Installed now (ready to use)

### Frontend/app
- eslint
- eslint-config-expo
- @typescript-eslint/parser
- @typescript-eslint/eslint-plugin
- eslint-plugin-react
- eslint-plugin-react-hooks
- eslint-plugin-react-native
- eslint-plugin-security
- eslint-plugin-import
- eslint-config-prettier
- prettier
- semgrep (via npx)

### Server
- eslint
- @typescript-eslint/parser
- @typescript-eslint/eslint-plugin
- eslint-plugin-security
- eslint-plugin-import
- eslint-plugin-jest
- eslint-config-prettier
- prettier
- @stoplight/spectral-cli
- @stoplight/prism-cli
- @redocly/cli
- newman
- artillery
- msw
- jest-image-snapshot
- semgrep (via npx)

### Root (web/accessibility)
- pa11y-ci
- lighthouse
- @axe-core/cli
- alex
- write-good

### Python (local user install)
- sqlfluff
- schemathesis
- checkov

## Commands agents can run immediately

### App (repo root)
- `npm run typecheck`
- `npm run lint`
- `npm run lint:fix`
- `npm run format`
- `npm run format:check`
- `npm run quality:app`
- `npm run quality:server`
- `npm run quality:all`
- `npm run security:semgrep`
- `npm run preview:ota -- --message "Short summary"`
- `npm run preview:web-deploy`
- `npm run preview:hotload -- --message "Short summary"`

### Server (`server/`)
- `npm run typecheck`
- `npm run lint`
- `npm run lint:fix`
- `npm run test`
- `npm run test:watch`
- `npm run test:coverage`
- `npm run lint:api`
- `npm run security:audit`
- `npm run security:semgrep`
- `npm run quality`

## CI free-tooling added
- `.github/workflows/agent-tooling-free.yml`
- PR gates: app quality, server quality, semgrep SAST, gitleaks secret scanning

## Not auto-installable in this Linux runtime
- Xcode / iOS simulators
- Android Studio GUI tools
- Burp Suite GUI

These require local workstation installs, but agents can still reference them in recommendations.

### Repository Memory Tools
- `repo_memory_index`: Indexes repository content for search.
- `repo_memory_search`: Searches the indexed repository content.

## Core Subsystems Status

- **Voice Channel**: PRODUCTION READY
  - **Last Check**: Deterministic voice test via ASAPTester successful.
  - **Components**: Deepgram (STT), ElevenLabs (TTS), Discord connection.
  - **Notes**: System is responsive and basic logic is confirmed working.

## Pending Free Tool Requests

## Requested Tool Coverage (Apr 2026)

Installed locally now:
- Raj/API: Spectral, Prism CLI, Newman, Redocly
- Max/QA: Artillery, MSW, Jest Image Snapshot
- Sophie/UX: pa11y-ci, Lighthouse

Centralized in GCP Cloud Build pipeline (`cloudbuild.tooling.yaml`):
- OWASP ZAP baseline
- Checkov
- Trivy
- k6
- Schemathesis

Still external/manual (not bundled in repo runtime):
- Snyk CLI
- Infracost CLI
- Grammarly/Hemingway SaaS integrations (optional, no official stable CLI flow)

## Verified Usability (Apr 2026)

Verified executable now:
- `sqlfluff --version` => 4.1.0
- `st --version` (Schemathesis) => 4.15.0
- `checkov --version` => 3.2.513
- `lighthouse --version` => 13.0.3
- `pa11y-ci --version` => 4.1.0
- `axe --version` => 4.11.1
- `spectral --version` => 6.15.0
- `prism --version` => 5.14.2
- `newman --version` => 6.2.2
- `redocly --version` => 2.25.4
- `artillery --version` => 2.0.30
- `msw` and `jest-image-snapshot` module resolution => OK
- `alex --version` => 11.0.1
- `write-good --version` => 1.0.8

Local path note for python CLIs:
- User install bin is `/var/data/python/bin` (add to PATH if calling binaries directly)

## Credentials You Need To Provide

Required for bot/app runtime:
- `DISCORD_BOT_TOKEN`
- `DISCORD_TEST_BOT_TOKEN`
- `DISCORD_GUILD_ID`
- `GEMINI_API_KEY` (or Vertex AI auth/project settings)
- `ELEVENLABS_API_KEY`
- `DEEPGRAM_API_KEY`
- `DATABASE_URL`

Optional (only if you want these tools active):
- `SNYK_TOKEN` (Snyk)
- `INFRACOST_API_KEY` (Infracost)

Not API-key-ready in current flow (needs alternative integration):
- Grammarly
- Hemingway

Free replacements now available for copy quality checks:
- Inclusive language lint: `alex`
- Readability/style lint: `write-good`

## Latest Validation (Apr 2026)

- Fast readiness smoke: 17 passed, 0 failed (critical gates passed)
- Extra checks: 3 passed, 0 failed (channel hygiene, ElevenLabs API, ElevenLabs TTS)
- Report: `server/smoke-reports/smoke-2026-04-06T06-06-59-025Z.json`

Interpretation:
- All agents can run their current smoke checks on the app.
- Core requested OSS tooling is available either locally (npm) or centrally via GCP pipeline.
- Remaining items are external/SaaS integrations and not required for current smoke readiness.

## Non-Response Findings

- Root cause observed: smoke tester role mention lookup used strict `candidate.name === roleName` matching, so any role naming drift forced fallback to plain `@handle`, which can reduce reliable routing.
- Fix applied in `server/src/discord/tester.ts`: role mention resolution now matches case-insensitively with alias-based normalization and only falls back to `@handle` when no matching role is found.
- Additional finding: ad-hoc CAN/CANT prompts sent from the test-bot identity are not a reliable trigger for agent workflow; the proven path is the built-in `discord:test` smoke flow.

## Agent Tool Status (runtime)

- `repo_memory_index`: **READY** - Successfully indexes repository files (validated by `repo_memory_index()` returning 'Repo index updated').
- `repo_memory_search`: **READY** - Successfully searches the repository index (validated by `repo_memory_search('problem_types')` returning relevant results).
- `mobile_harness_tools`: **DEGRADED** - Experiencing `net::ERR_CONNECTION_REFUSED` errors. Suspected cause is Chrome crashing due to insufficient Cloud Run memory or missing system dependencies. 
- `gcp_run_describe`: **DEGRADED** - Does not return env vars or image details.
- `read_logs`: **OFFLINE** - Failing with a credentials error. Use `gcp_logs_query` as a workaround.
- `close_thread` (conceptual): **MISSING** - No direct tool to close Discord threads. `delete_channel` does not support thread names/IDs. Requires a new tool.
- `Gemini API`: **DEGRADED** - Persistent transient throughput errors are still occurring. The daily token limit exhaustion has been resolved with a budget increase. Strategy: Reduce parallel requests and prioritize `repo_memory_search` to minimize token load.
