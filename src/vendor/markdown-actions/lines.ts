// Adapted from markdown-actions 1.3.0, src/operations/list.js,
// src/operations/block.js and src/core/selection.js. See LICENSE and README.md.

import type { MarkdownEdit, SelectedMarkdown } from "../../types.js";

const bullet = /^[-*+] /;
const ordered = /^\d+\.\s+/;
const quote = /^> /;

function surroundingNewlines(text: string, edge: RegExp) {
  const count = text.match(edge)?.[0].length ?? 0;
  return /\S/.test(text) && count < 2 ? "\n".repeat(2 - count) : "";
}

function shiftPosition(position: number, start: number, originalLines: string[], editedLines: string[]) {
  let oldStart = start;
  let newStart = start;
  for (const [index, original] of originalLines.entries()) {
    const edited = editedLines[index];
    if (position <= oldStart + original.length) {
      return newStart + Math.max(0, position - oldStart + edited.length - original.length);
    }
    oldStart += original.length + 1;
    newStart += edited.length + 1;
  }
  return position;
}

export function toggleLines({ value, selectionStart, selectionEnd }: SelectedMarkdown, kind: "quote" | "ordered" | "bullet"): MarkdownEdit {
  const start = selectionStart === 0 ? 0 : value.lastIndexOf("\n", selectionStart - 1) + 1;
  const nextBreak = value.indexOf("\n", selectionEnd);
  const end = nextBreak === -1 ? value.length : nextBreak;
  const lines = value.slice(start, end).split("\n");
  const isQuote = kind === "quote";
  const prefix = isQuote ? quote : kind === "ordered" ? ordered : bullet;
  const opposite = kind === "ordered" ? bullet : ordered;
  const marker = (index: number) => isQuote ? "> " : kind === "ordered" ? `${index + 1}. ` : "- ";

  const remove = lines.every((line) => prefix.test(line));
  const stripped = remove ? lines.map((line) => line.replace(prefix, "")) : lines;
  const unlisted = !isQuote && stripped.every((line) => opposite.test(line))
    ? stripped.map((line) => line.replace(opposite, ""))
    : stripped;
  const edited = remove ? unlisted : unlisted.map((line, index) => marker(index) + line);
  const before = isQuote && !remove ? surroundingNewlines(value.slice(0, start), /\n*$/) : "";
  const after = isQuote && !remove ? surroundingNewlines(value.slice(end), /^\n*/) : "";

  const firstLine = lines[0];
  const existing = isQuote ? firstLine.match(quote) : firstLine.match(prefix) ?? firstLine.match(opposite);
  const shift = existing && prefix.test(firstLine)
    ? (position: number) => Math.max(start, position - existing[0].length)
    : (position: number) => position + marker(0).length - (existing?.[0].length ?? 0);
  let selectStart = shift(selectionStart);
  let selectEnd = shift(selectionEnd);
  if (selectionStart !== selectionEnd && !before && !after) {
    selectStart = selectionStart === start ? start : shiftPosition(selectionStart, start, lines, edited);
    selectEnd = shiftPosition(selectionEnd, start, lines, edited);
  }

  return { start, end, text: before + edited.join("\n") + after, selectStart, selectEnd };
}
