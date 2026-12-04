// Adapted from markdown-actions 1.3.0, src/core/detection.js.
// Only formats exposed by Tint are returned.

import type { SelectedMarkdown } from "../../types.js";

export type DetectedFormat = "bold" | "italic" | "bullet-list" | "numbered-list" | "quote";

export function getActiveFormats({ value, selectionStart, selectionEnd }: SelectedMarkdown): DetectedFormat[] {
  const formats: DetectedFormat[] = [];
  const start = selectionStart === 0 ? 0 : value.lastIndexOf("\n", selectionStart - 1) + 1;
  const nextBreak = value.indexOf("\n", selectionStart);
  const line = value.slice(start, nextBreak === -1 ? value.length : nextBreak);

  if (/^[-*+] /.test(line) && !/^[-*+] \[[ xX]\] /.test(line)) formats.push("bullet-list");
  if (/^\d+\.\s/.test(line)) formats.push("numbered-list");
  if (line.startsWith("> ")) formats.push("quote");

  const surrounding = value.slice(Math.max(0, selectionStart - 10), selectionEnd + 10);
  const before = value.slice(Math.max(0, selectionStart - 100), selectionStart);
  const after = value.slice(selectionEnd, selectionEnd + 100);
  if (["**", "__"].some((marker) => surrounding.includes(marker) && before.includes(marker) && after.includes(marker))) {
    formats.push("bold");
  }

  const singleMarker = (character: string) => {
    const marker = character === "*" ? "\\*" : character;
    return new RegExp(`(^|[^${marker}])${marker}[^${marker}]*$`).test(before)
      && new RegExp(`^[^${marker}]*${marker}(?!${marker})`).test(after);
  };
  if (["_", "*"].some((marker) => surrounding.includes(marker) && singleMarker(marker))) formats.push("italic");

  return formats;
}
