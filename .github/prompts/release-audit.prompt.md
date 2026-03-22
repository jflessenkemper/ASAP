---
description: "Pre-release pipeline: runs all 8 audit agents in order. Copy/paste each @agent line into chat sequentially."
---
# 🚀 Pre-Release Audit Checklist

Run each agent in order. Copy the prompt, switch to that agent, paste, and go.
Stop and fix any critical/blocking findings before proceeding to the next agent.

---

## 1. Security Auditor
> Blocks everything if critical vulnerabilities found.
```
full audit
```

## 2. API Reviewer
> Fix contract issues before other agents test against the API.
```
full audit
```

## 3. DBA
> Schema and query fixes before performance testing.
```
Review current schema, check for missing indexes, audit all queries for N+1 patterns, and verify migration safety
```

## 4. Performance
> Measure after API and database are sound.
```
full audit
```

## 5. QA
> Break the app, then write tests to prevent regressions.
```
full audit — break the app, then write tests for every bug found plus all untested API routes and critical components
```

## 6. Copywriter
> Fix all user-facing strings before UX review.
```
full copy audit
```

## 7. UX Reviewer
> Final UX and accessibility pass after copy is finalized. Run twice — once in each mode.

Karen mode (friction testing):
```
full experience
```

Accessibility mode (WCAG + breakpoints):
```
full a11y audit
```

## 8. DevOps
> Everything is clean — now ship it.
```
full audit — verify CI/CD, EAS config, environment management, and app store readiness
```
