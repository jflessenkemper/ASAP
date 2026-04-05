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
- semgrep (via npx)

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

## Core Subsystems Status

- **Voice Channel**: PRODUCTION READY
  - **Last Check**: Deterministic voice test via ASAPTester successful.
  - **Components**: Deepgram (STT), ElevenLabs (TTS), Discord connection.
  - **Notes**: System is responsive and basic logic is confirmed working.

## Agent Tool Status (runtime)

- `gcp_run_describe`: **DEGRADED** - Does not return env vars or image details.
- `read_logs`: **OFFLINE** - Failing with a credentials error. Use `gcp_logs_query` as a workaround.
