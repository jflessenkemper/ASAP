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

## Commands agents can run immediately

### App (repo root)
- `npm run typecheck`
- `npm run lint`
- `npm run lint:fix`
- `npm run format`
- `npm run format:check`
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
- `npm run quality`

## Not auto-installable in this Linux runtime
- Xcode / iOS simulators
- Android Studio GUI tools
- Burp Suite GUI

These require local workstation installs, but agents can still reference them in recommendations.
