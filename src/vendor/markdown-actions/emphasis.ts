// Adapted from markdown-actions 1.3.0, src/operations/inline.js and
// src/core/selection.js. See LICENSE and README.md in this directory.

import type { MarkdownEdit, SelectedMarkdown } from "../../types.js";

type MarkerRun = { start: number; end: number };

const isEmphasis = (character: string) => character === "*" || character === "_";
const isMarker = (character: string) => isEmphasis(character) || character === "~";
const openingPunctuation = /[(\[{"'“‘]/;
const closingPunctuation = /[.,;:!?)\]}"'”’]/;

function runsBetween(value: string, from: number, to: number) {
  const runs: MarkerRun[] = [];
  for (let i = from; i < to; i++) {
    const last = runs[runs.length - 1];
    if (last && value[last.start] === value[i]) last.end = i + 1;
    else runs.push({ start: i, end: i + 1 });
  }
  return runs;
}

function findWrap(value: string, start: number, end: number, sizeOf: (length: number) => number) {
  let open = start;
  while (open > 0 && isMarker(value[open - 1])) open--;
  let close = end;
  while (close < value.length && isMarker(value[close])) close++;
  const before = runsBetween(value, open, start).reverse();
  const after = runsBetween(value, end, close);
  const size = (run: MarkerRun) => sizeOf(run.end - run.start);

  for (const character of ["*", "_"]) {
    const carries = (run: MarkerRun) => value[run.start] === character && size(run) > 0;
    const opening = before.find(carries);
    const closing = after.find(carries);
    if (opening && closing && size(opening) === size(closing)) {
      return { open: opening.end - size(opening), close: closing.start, size: size(opening) };
    }
  }
}

function insideMarkers(value: string, start: number, end: number) {
  for (;;) {
    while (start < end && isEmphasis(value[start])) start++;
    while (end > start && isEmphasis(value[end - 1])) end--;
    // Paired tildes can surround emphasis even though Tint doesn't toggle them.
    let opening = 0;
    while (start + opening < end && value[start + opening] === "~") opening++;
    let closing = 0;
    while (end - closing > start + opening && value[end - 1 - closing] === "~") closing++;
    if (opening === 0 || opening !== closing) return { start, end };
    start += opening;
    end -= closing;
  }
}

function targetRange(value: string, selectionStart: number, selectionEnd: number) {
  let start = selectionStart;
  let end = selectionEnd;
  const collapsed = start === end;
  if (collapsed) {
    while (value[start] && start > 0 && !/\s/.test(value[start - 1])) start--;
    while (value[end] && !/\s/.test(value[end])) end++;
    while (start < end && openingPunctuation.test(value[start])) start++;
    while (end > start && closingPunctuation.test(value[end - 1])) end--;
  }
  while (start < end && /\s/.test(value[start])) start++;
  while (end > start && /\s/.test(value[end - 1])) end--;
  const inside = insideMarkers(value, start, end);
  // Keep the caret inside an empty marker pair.
  if (collapsed && !/[^*_~]/.test(value.slice(inside.start, inside.end))) {
    return { start: selectionStart, end: selectionStart };
  }
  return inside;
}

export function toggleEmphasis({ value, selectionStart, selectionEnd }: SelectedMarkdown, bold: boolean): MarkdownEdit {
  const { start, end } = targetRange(value, selectionStart, selectionEnd);
  const hasSelection = selectionStart !== selectionEnd;
  const caret = Math.min(Math.max(selectionStart, start), end);
  // A marker run carries bold if it has at least two characters and italic if its length is odd.
  const boldSize = (length: number) => length >= 2 ? 2 : 0;
  const italicSize = (length: number) => length % 2;
  const wrap = findWrap(value, start, end, bold ? boldSize : italicSize);
  if (wrap) {
    return {
      start: wrap.open,
      end: wrap.close + wrap.size,
      text: value.slice(wrap.open + wrap.size, wrap.close),
      selectStart: (hasSelection ? start : caret) - wrap.size,
      selectEnd: (hasSelection ? end : caret) - wrap.size,
    };
  }

  const marker = bold ? "**" : "_";
  return {
    start,
    end,
    text: marker + value.slice(start, end) + marker,
    selectStart: (hasSelection ? start : caret) + marker.length,
    selectEnd: (hasSelection ? end : caret) + marker.length,
  };
}
