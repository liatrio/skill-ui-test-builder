#!/bin/sh
set -e

REPO_ROOT="$(git rev-parse --show-toplevel)"
SKILL_SRC="$REPO_ROOT/skills/ui-test-builder"
AGENTS_TARGET="$HOME/.agents/skills/ui-test-builder"
CLAUDE_TARGET="$HOME/.claude/skills/ui-test-builder"

if [ "${1}" = "-u" ]; then
  rm -v "$AGENTS_TARGET" "$CLAUDE_TARGET"
  echo "Dev uninstall complete."
else
  ln -sfhv "$SKILL_SRC" "$AGENTS_TARGET"
  ln -sfhv "$AGENTS_TARGET" "$CLAUDE_TARGET"
  echo "Dev install complete: $SKILL_SRC"
fi
