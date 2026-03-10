#!/usr/bin/env bash
set -euo pipefail

# Enforce token usage in style rules. Token declarations are excluded.
pattern='^\s*(color|border(?:-color|-bottom-color)?|background(?:-color)?|text-decoration-color|outline|fill)\s*:\s*(#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\()'

if rg -n --no-heading --pcre2 "$pattern" styles/*.css; then
  echo ""
  echo "Raw color literals found in style rules. Use tokens instead."
  exit 1
fi

echo "No raw color literals found in color-related style rules."
