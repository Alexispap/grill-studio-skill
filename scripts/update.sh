#!/bin/sh
# Opt-in update for an existing installation. Run as the installing user.
set -eu
case "${1:-}" in
  codex|lite)
    plugin=grill-studio
    if [ "$1" = lite ]; then plugin=grill-studio-lite; fi
    codex plugin marketplace upgrade alexispap-skills
    codex plugin add "$plugin@alexispap-skills"
    ;;
  short)
    dir="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills/grill-studio"
    test "$(git -C "$dir" remote get-url origin)" = https://github.com/Alexispap/grill-studio-skill.git
    test "$(git -C "$dir" branch --show-current)" = claude-short
    test -z "$(git -C "$dir" status --porcelain)"
    git -C "$dir" pull --ff-only origin claude-short
    ;;
  *) echo 'Choose codex, lite or short.' >&2; exit 2 ;;
esac
