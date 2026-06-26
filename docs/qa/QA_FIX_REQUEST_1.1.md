# QA Fix Request — Story 1.1 (CRITICAL)

**Story:** 1.1 — Fundação do Projeto e Canary  
**Reviewer:** Quinn (Test Architect)  
**Date:** 2026-06-26  
**Gate Status:** FAIL (Blocking)  
**Fix Category:** Critical — Compilation/Build  

---

## 🔴 Critical Issues (MUST FIX)

### Issue 1: Missing `apps/web/package.json` — **BLOCKS AC1, AC3, AC4**

**Severity:** CRITICAL  
**Impact:** Story cannot pass QA; app cannot build, lint, typecheck, or run

#### Problem Description

The commit includes partial Next.js setup (`next.config.ts`, `tsconfig.json`, `src/app/*`, etc.) but **omits the essential `apps/web/package.json`** that declares:
- Next.js, React, TypeScript dependencies
- Build/dev/lint/typecheck scripts
- Workspace integration with root `package.json`

**Without this file:**
```bash
$ npm run lint
sh: next: command not found  # ❌ next is not installed in workspace

$ npm run typecheck
sh: tsc: command not found  # ❌ TypeScript not available

$ npm run test
[no test runner installed]  # ❌ Vitest missing
```

**Failed ACs:**
- **AC1:** "npm workspaces está em lugar" ✗ (workspace incomplete)
- **AC3:** "ESLint + Prettier configurados" ✗ (npm scripts don't exist)
- **AC4:** "pipeline CI (lint + typecheck) passa" ✗ (scripts unreachable)

#### Root Cause

@dev used `create-next-app` to bootstrap but the generated `apps/web/package.json` was not included in the git commit. Likely causes:
1. File was gitignored by mistake
2. Commit was incomplete
3. Script path misconfiguration

#### Fix Required

Create `apps/web/package.json` with:
- Next.js 15.x, React 19.x, TypeScript 5.x
- Development dependencies: ESLint, Prettier, Tailwind, Vitest
- Build/dev/lint/typecheck/test scripts
- `@rhub/*` internal packages as dependencies
- Supabase SSR integration

**Owner:** @dev  
**Effort:** ~15 minutes  
**Blocker for:** Story completion, AC1–AC4 validation, next stories (1.2+)

---

## Specific Corrections

### File: `apps/web/package.json` (Create New)

```json
{
  "name": "@rhub/web",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "format": "prettier --write .",
    "typecheck": "tsc --noEmit",
    "test": "vitest"
  },
  "dependencies": {
    "next": "^15.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "@supabase/ssr": "^0.8.0",
    "@supabase/supabase-js": "^2.45.0",
    "zod": "^3.22.0",
    "date-fns": "^3.0.0",
    "@rhub/shared": "*",
    "@rhub/auth": "*",
    "@rhub/catalogo": "*"
  },
  "devDependencies": {
    "typescript": "^5.3.0",
    "@types/node": "^20.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "next-env": "^11.5.0",
    "prettier": "^3.1.0",
    "eslint": "^8.54.0",
    "eslint-config-next": "^15.0.0",
    "tailwindcss": "^4.0.0",
    "postcss": "^8.4.0",
    "autoprefixer": "^10.4.0",
    "vitest": "^1.0.0",
    "@vitest/ui": "^1.0.0"
  }
}
```

---

## Validation After Fix

After @dev commits the corrected files, re-run:

```bash
# Install workspace dependencies
npm install

# Verify lint works
npm run lint

# Verify typecheck works
npm run typecheck

# Verify tests can be discovered
npm run test -- --list

# Verify health route is correct
cat apps/web/src/app/health/route.ts
```

**Expected:** All commands succeed without "command not found" errors.

---

## Owner & Next Steps

**Assigned to:** @dev (Dex)  
**Next Gate:** Re-review after commit  
**Timeline:** Block until fixed (no workarounds)

Once fixed:
1. @dev commits corrected files
2. @qa re-runs this checklist
3. Gate status moves from FAIL → Review Phase 2

---

## Notes for Dev

- Do NOT modify any other sections of the story (AC, Scope, etc.)
- Update the File List with the new `apps/web/package.json`
- Log the fix in Change Log with timestamp
- Recommended: Test locally (`npm install && npm run lint`) before committing
