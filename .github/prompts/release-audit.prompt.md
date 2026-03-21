---
description: "Pre-release pipeline: runs all audit agents in order. Copy/paste each @agent line into chat sequentially."
---
# 🚀 Pre-Release Audit Checklist

Run each agent in order. Copy the prompt, switch to that agent, paste, and go.

## 1. Security Auditor
```
full audit
```

## 2. API Reviewer
```
full audit
```

## 3. dba
```
Review current schema, check for missing indexes, audit all queries for N+1 patterns, and verify migration safety
```

## 4. Performance
```
full audit
```

## 5. Test Writer
```
full coverage audit — set up test framework if missing, write tests for all API routes and critical components
```

## 6. Copywriter
```
full copy audit
```

## 7. ui-a11y-reviewer
```
Full accessibility and visual polish audit of all components
```

## 8. Karen
```
full experience
```

## 9. QA Breaker
```
full audit
```

## 10. DevOps
```
full audit — verify CI/CD, EAS config, environment management, and app store readiness
```
