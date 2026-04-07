# GCP-Centralized World-Class Tooling

This project now includes a centralized Cloud Build pipeline for free/OSS engineering tooling requested by agents.

## Pipeline file

- `cloudbuild.tooling.yaml`

## What it runs

- TypeScript and test validation (app + server)
- API lint checks with Spectral (when `server/openapi.yaml` exists)
- API contract collection checks with Newman (when Postman collections exist)
- SQL migration linting with sqlfluff (Postgres dialect)
- IaC security scanning with Checkov (`terraform/`)
- Vulnerability scanning with Trivy (filesystem scan)
- Accessibility checks with pa11y (requires `_FRONTEND_URL`)
- Lighthouse perf audit (optional; requires `_FRONTEND_URL`)
- OWASP ZAP baseline scan (optional; requires `_FRONTEND_URL`)

## Run commands

From repo root:

```bash
npm run tooling:audit:gcp
```

Or async:

```bash
npm run tooling:audit:gcp:async
```

## Optional substitutions

You can enable URL-based checks by passing substitutions:

```bash
gcloud builds submit \
  --config cloudbuild.tooling.yaml \
  --substitutions _FRONTEND_URL=https://your-preview-url,_RUN_LIGHTHOUSE=true,_RUN_NEWMAN=true,_RUN_ZAP_BASELINE=false \
  .
```

## Notes

- The pipeline is designed to skip gracefully when optional inputs/files are missing.
- This keeps tooling centralized in GCP while remaining usable across environments.
