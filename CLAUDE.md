# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repository is

This started as a **greenfield install of the Synkra AIOX framework** (`@aiox-squads/core` v5.2.9), installed 2026-06-23. AIOX is a meta-framework that orchestrates AI agents through a story-driven development methodology.

The framework ships inside `.aiox-core/`. The project has since progressed past the greenfield stage: a root `package.json` (`rhub@0.0.1`, npm workspaces) now exists, and real application code lives under `apps/web` (Next.js) and `packages/*`. Project work (per the L4 paths in the boundary model) goes into `docs/stories/`, `packages/`, `apps/`, `tests/`, which already exist and are actively used.

## IMPORTANT: documented-vs-actual discrepancy

`AGENTS.md`, `.claude/CLAUDE.md`, and the framework docs may still reference commands and directories from the original template that have since diverged. Verify before assuming:

- There **is** a root `package.json` (`rhub@0.0.1`) with npm workspaces (`apps/*`, `packages/*`). It defines `dev`, `build`, `lint`, `typecheck`, `test` (all proxied via `--workspace @rhub/web`), plus `format` and `prepare` (husky). These **are runnable** from the repo root.
- `packages/`, `tests/`, `docs/` exist and hold real project artifacts. `apps/web` holds the Next.js app. `bin/` and `squads/` referenced in older docs still do **not** exist — the AIOX CLI entrypoint remains `.aiox-core/cli/index.js`, invoked directly with Node (no global `aiox` binary installed).
- `.aiox-core/package.json` (`@aiox-squads/core-internal`, `private`) still declares only framework runtime deps and is separate from the root `package.json`.

When a task says "run the tests/lint," the root `npm run lint` / `npm run typecheck` / `npm test` now work — but they proxy to the `@rhub/web` workspace, so confirm scope (root vs. `apps/web`) before reporting pass/fail.

## CLI

The framework CLI is Commander.js-based, named `aiox`, entrypoint `.aiox-core/cli/index.js`. No global `aiox` binary is installed yet, so invoke it directly with Node:

```bash
node .aiox-core/cli/index.js <command>
```

Registered top-level commands: `workers`, `manifest`, `qa`, `mcp`, `migrate`, `generate`, `metrics`, `config`, `pro`. Run any with `--help` for subcommands and flags.

Node `>=18`, npm `>=9` (per `.aiox-core/package.json` engines).

## Authoritative rule sources (do not duplicate — read these)

This root file is orientation only. The binding rules live elsewhere and are auto-loaded:

- **`.aiox-core/constitution.md`** — formal Constitution. 6 articles, NON-NEGOTIABLE gates. Article I (CLI First), Article II (Agent Authority) are absolute.
- **`.claude/CLAUDE.md`** — full project instructions (agent system, methodology, L1–L4 boundary model, code-intel, graph dashboard).
- **`.claude/rules/*.md`** — contextual rules auto-loaded by Claude Code (agent-authority, agent-handoff, handoff-consolidation, workflow-execution, story-lifecycle, etc.). Rules with `paths:` frontmatter load only when matching files are edited.
- **`.claude/settings.json`** — deny/allow rules that deterministically enforce the L1–L4 framework/project boundary (`boundary.frameworkProtection` toggle in `.aiox-core/core-config.yaml`).

## Big-picture architecture

### Agent orchestration model
Work is driven by **stories**, not ad-hoc edits. Each AIOX agent has a persona and *exclusive* authorities — the most important being that **only `@devops` (Gage) may `git push`, create PRs, manage MCP, or do releases**. Agents are activated with `@agent-name` and use `*command` syntax. The full delegation matrix is in `.claude/rules/agent-authority.md`.

Agent definitions live in `.aiox-core/development/agents/` (e.g. `dev.md`, `architect.md`). Per-IDE copies are generated into each IDE's config dir (see below).

### The four primary workflows
Defined in `.claude/rules/workflow-execution.md`. Workflows are composed of **tasks** (in `.aiox-core/development/tasks/`), not agents — a validated task is law and runs as configured regardless of executor.
1. **Story Development Cycle (SDC)** — primary: Create (@sm) → Validate (@po) → Implement (@dev) → QA Gate (@qa).
2. **QA Loop** — iterative review/fix, max 5 iterations.
3. **Spec Pipeline** — turns informal requirements into an executable spec, gated by a complexity score.
4. **Brownfield Discovery** — 10-phase legacy assessment.

### `.aiox-core/` layout (framework, L1/L2 — never modify by default)
- `cli/` — Commander CLI and subcommands (`cli/commands/*`).
- `core/` — engine internals (elicitation engine, code-intel provider, graph-dashboard).
- `development/` — `agents/`, `tasks/`, `templates/`, `checklists/`, `workflows/`, `agent-teams/`. The reusable building blocks of all workflows.
- `infrastructure/scripts/` — generators (component-generator, template-engine, dependency-analyzer) exported from `.aiox-core/index.js`.
- `data/`, `schemas/`, `manifests/`, `presets/` — config data, JSON schemas, the `install-manifest.yaml` (SHA256 file tracking for brownfield upgrades), and presets.
- `core-config.yaml` — the live project config: IDE selection, doc locations, story/QA paths, lazy-loading sections. **This is L3 and editable.**

### Multi-IDE configuration
This install targets three IDEs simultaneously (`core-config.yaml` → `ide.selected`): `claude-code`, `codex`, `gemini`. Each gets a generated copy of agents/rules from the canonical sources in `.aiox-core/`:

| IDE | Governing file(s) |
|-----|-------------------|
| Claude Code | `.claude/CLAUDE.md`, `.claude/rules/`, `.claude/agents/`, `.claude/commands/` |
| Codex CLI | `AGENTS.md`, `.codex/agents/`, `.codex/skills/` |
| Gemini | `.gemini/` (`rules/`, `commands/`, `hooks/`) |

`.cursor/rules/agents/*.mdc` and `.github/agents/*.agent.md` also exist as generated mirrors. Keep these in sync via the framework's sync tooling rather than hand-editing individual copies.

### Constitutional gate: No Invention (Article IV)
Every requirement/spec statement MUST trace to an existing artifact (FR-*, NFR-*, CON-*, or a research finding). Do not invent features, requirements, or "Common Development Tasks." Work strictly from stories and the existing artifacts.

## Environment

Copy `.env.example` → `.env` and fill credentials. Notable keys: `DEEPSEEK_API_KEY` (drives the `claude-free` command), `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `EXA_API_KEY`. `.env` and `*.key`/`*.pem` are gitignored.

## Git

This is a git repository with `origin` set to `https://github.com/PedroAu/RHub.git` (branch `main`). `git push`/PR/release operations remain reserved exclusively for `@devops` (Constitution Article II) regardless of repo age.
