# UI Test Builder

An agentic skill that bootstraps and maintains Playwright UI test coverage. It produces a **Flow Map** — a structured catalog of user-facing behaviors — and generates a Playwright test suite from it.

## Install

```sh
npx skills add liatrio-forge/ui-test-builder
```

## Local development

To link the skill from this repo into your global Claude Code install:

```sh
./dev-install.sh
```

This creates symlinks in `~/.agents/skills/` and `~/.claude/skills/` pointing back to `skills/ui-test-builder/` in this repo, so edits take effect immediately without reinstalling.
