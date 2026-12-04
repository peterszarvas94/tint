#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "Usage: bash scripts/sync-site-design.sh [--check] <vanilia-checkout> [revision]" >&2
  exit 2
}

check=false
if [[ ${1:-} == --check ]]; then
  check=true
  shift
fi
[[ $# == 1 || ( $# == 2 && $check == false ) ]] || usage

vanilia=$(git -C "$1" rev-parse --show-toplevel)
cd "$(dirname "${BASH_SOURCE[0]}")/.."
pin=site/shared/vanilia-revision

if $check; then
  revision=$(<"$pin")
else
  revision=${2:-origin/master}
fi
commit=$(git -C "$vanilia" rev-parse --verify --end-of-options "${revision}^{commit}")

scratch=$(mktemp -d)
trap 'rm -f "$scratch/DESIGN.md" "$scratch/site.css"; rmdir "$scratch"' EXIT

git -C "$vanilia" show "$commit:DESIGN.md" > "$scratch/DESIGN.md"
git -C "$vanilia" show "$commit:static/shared/site.css" > "$scratch/site.css"

if $check; then
  cmp "$scratch/DESIGN.md" DESIGN.md
  cmp "$scratch/site.css" site/shared/site.css
else
  git -C "$vanilia" merge-base --is-ancestor "$commit" origin/master
  mkdir -p site/shared
  cp "$scratch/DESIGN.md" DESIGN.md
  cp "$scratch/site.css" site/shared/site.css
  printf '%s\n' "$commit" > "$pin"
fi

printf 'Shared site design matches Vanilia %s.\n' "$commit"
