# Antigravity Workspace Guide

Project-wide architecture, stack, commands, and non-negotiables are defined in
`AGENTS.md` at the repository root.

## Antigravity Customizations

- **Domain Rules (`.agents/rules/`):**
  - `data-layer.md` — Server actions, `"use cache"` reads, Drizzle/Neon, API routes
  - `routes-seo.md` — App Router pages, Cache Components static shells, metadata, `proxy.ts`
  - `security.md` — Auth, rate limits, Cloudinary uploads, CSP/headers, PII handling
  - `ui-design.md` — LinkedIn look, semantic tokens, responsive layout, accessibility
- **Workflows (`.agents/skills/`):**
  - `add-page` — Scaffold a new App Router page with metadata, skeleton, and sitemap/robots
  - `commit-message` — Draft a Conventional Commits message (never stage/commit/push)
  - `db-change` — Safe Drizzle schema + migration workflow (owner runs `db:migrate`)
  - `server-action` — Create `next-safe-action` mutations + `react-hook-form` dialogs
  - `upgrade-deps` — Tiered dependency upgrades without `--force` / `--legacy-peer-deps`
  - `verify` — Full quality gate (`typecheck`, `lint`, `format:check`, `test`, `build`, bundle check)
  - `visual-check` — Headless Chrome screenshot & horizontal overflow check

## Environment Notes

- **Formatting:** Unlike Claude Code's post-edit hook, Antigravity does not run
  `.claude/hooks/format.mjs` automatically; run `npm run format:check` (or
  `npm run format`) before finishing.
- **Windows + Sandbox:** When running `verify` or `visual-check` scripts that
  start a local Next.js server (`next start -p 3123`), start and probe the server
  within the same command (or run outside the sandbox if needed for browser checks).
