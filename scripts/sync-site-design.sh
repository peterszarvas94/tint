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
sources=(DESIGN.md static/shared/site.css static/tabs.js src/shared/position-editor-popup.ts)
targets=(DESIGN.md site/shared/site.css site/tabs.js src/shared/position-editor-popup.ts)
trap 'rm -f "$scratch"/*; rmdir "$scratch"' EXIT

for i in "${!sources[@]}"; do
  git -C "$vanilia" show "$commit:${sources[i]}" > "$scratch/$i"
done

if ! $check; then
  git -C "$vanilia" merge-base --is-ancestor "$commit" origin/master
fi
for i in "${!targets[@]}"; do
  if $check; then
    cmp "$scratch/$i" "${targets[i]}"
  else
    mkdir -p "$(dirname "${targets[i]}")"
    cp "$scratch/$i" "${targets[i]}"
  fi
done
if ! $check; then
  printf '%s\n' "$commit" > "$pin"
fi

printf 'Shared site design matches Vanilia %s.\n' "$commit"
