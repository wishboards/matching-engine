# Project Style Guidelines & Conventions: @wishboards/matching-engine

This document outlines the core coding conventions, documentation guardrails, and git/CI workflows for **@wishboards/matching-engine**. All autonomous agents and developers working on this repository should adhere to these principles.

---

## 1. Project Context & Invariants

- **Description:** A zero-dependency, pure TypeScript identity-based dynamic matchmaking and rules evaluation engine (`CC BY-NC 4.0`).
- **Runtime Purity:** Keep the library pure and framework-agnostic—zero runtime dependencies, no Express, SQLite, network, or filesystem I/O.
- **TSDoc as Source of Truth:** Detailed API signatures, type contracts, and `ValidationIssueCode` descriptions live in `src/*.ts` TSDoc comments so generated `.d.ts` files stay authoritative.

---

## 2. Documentation & Badge Guardrails

- **Targeted Edits Over Full-File Rewrites:** Never overwrite an existing documentation file (`README.md`, `CONTRIBUTING.md`, etc.) wholesale when updating specific sections. Use targeted edits on only the sections that need to change so unrelated metadata—especially header badges, license notices, and external URLs—is preserved verbatim.
- **Badge & External URL Integrity:** Never type or reconstruct URL-encoded badge endpoints (such as `img.shields.io/endpoint` or `badge-api.stryker-mutator.io`) from memory.
  - For the Stryker mutation badge, the `badge-api.stryker-mutator.io` path must match `STRYKER_DASHBOARD_PROJECT` in `.github/workflows/stryker.yml` (`github.com/wishboards/matching-engine/main` — note the `.com` in `github.com`).
  - Before committing any documentation change, inspect `git diff` line-by-line to confirm no unintended changes were made to badge or reference URLs.

---

## 3. Coding, Testing & Git Conventions

- **Conventional Commits:** Use conventional commit prefixes (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `ci:`, `chore:`) for commits and PR titles; `release-please` uses them to generate `CHANGELOG.md` and version bumps. Never lead a title with an emoji.
- **Quality Checks Before Commit:** Run `npm run lint`, `npm run type-check`, `npm run format:check`, `npm run build`, and `npm test`.
- **Windows / PowerShell Shell Safety (`--body-file`):** When authoring PR or issue bodies via `gh`, write multiline markdown to a scratch file and pass `--body-file <path>` rather than passing complex strings inline.
- **GitHub PR Auto-Merge:** Prefer enabling auto-merge (`gh pr merge --auto --squash --delete-branch <pr>`) after opening a PR.
