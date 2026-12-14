import { getActiveFormats } from "./vendor/markdown-actions/detection.js";
import type { DetectedFormat } from "./vendor/markdown-actions/detection.js";
import { toggleEmphasis } from "./vendor/markdown-actions/emphasis.js";
import { toggleLines } from "./vendor/markdown-actions/lines.js";
import type { HeadingLevel, MarkdownEdit, SelectedMarkdown, TintCommand } from "./types.js";

interface Command {
  label: string;
  edit(state: SelectedMarkdown): MarkdownEdit | undefined;
  active?: (state: SelectedMarkdown) => unknown;
  format?: DetectedFormat;
  level?: HeadingLevel;
}

// Formatting commands describe one replacement and the selection after it.
// The element applies that edit to its native textarea and owns history and events.
export type FormatName = Exclude<TintCommand, "image" | "link" | "undo" | "redo" | "horizontalRule" | "clearFormatting" | "indent" | "outdent" | "find">;
export const formats: Record<FormatName, Command> = {
  bold: adaptedCommand("Bold", "bold", (state) => toggleEmphasis(state, true)),
  italic: adaptedCommand("Italic", "italic", (state) => toggleEmphasis(state, false)),
  strike: { label: "Strikethrough", edit: strike, active: strikeRange },
  h1: headingCommand(1),
  h2: headingCommand(2),
  h3: headingCommand(3),
  h4: headingCommand(4),
  h5: headingCommand(5),
  h6: headingCommand(6),
  bulletList: adaptedCommand("Bulleted list", "bullet-list", (state) => toggleLines(state, "bullet")),
  taskList: { label: "Task list", edit: taskList, active: taskListActive },
  orderedList: adaptedCommand("Numbered list", "numbered-list", (state) => toggleLines(state, "ordered")),
  blockquote: adaptedCommand("Block quote", "quote", (state) => toggleLines(state, "quote")),
  code: { label: "Inline code", edit: inlineCode, active: inlineCodeRange },
  codeBlock: { label: "Code block", edit: fencedCode, active: fencedCodeRange },
};

function adaptedCommand(label: string, format: DetectedFormat, edit: (state: SelectedMarkdown) => MarkdownEdit): Command {
  // Keep the upstream final selection direction.
  return { label, format, edit: (state) => ({ ...edit(state), selectDirection: "none" }) };
}

export function formatActive(name: FormatName, state: SelectedMarkdown) {
  const command = formats[name];
  if (command.level) return command.level === headingPrefix(state)?.[1].length;
  if (command.active) return Boolean(command.active(state));
  return command.format !== undefined && getActiveFormats(state).includes(command.format);
}

const taskMarker = /^([ \t]*(?:[-+*]|\d+[.)])[ \t]+)\[([ xX])\](?:[ \t]+|$)/;

function taskListActive({ value, selectionStart }: SelectedMarkdown) {
  const start = lineStart(value, selectionStart);
  return taskMarker.test(value.slice(start, lineEnd(value, selectionStart)));
}

function taskList({ value, selectionStart, selectionEnd }: SelectedMarkdown): MarkdownEdit {
  const start = lineStart(value, selectionStart);
  const end = selectionEnd > start && value[selectionEnd - 1] === "\n"
    ? selectionEnd - 1
    : lineEnd(value, selectionEnd);
  const lines = value.slice(start, end).split("\n");
  const matches = lines.map((line) => taskMarker.exec(line));
  const remove = matches.every(Boolean);
  const edits = lines.map((line, index) => {
    const match = matches[index];
    if (remove && match) return line.replace(taskMarker, "$1");
    if (!remove && !match) {
      const marker = /^([ \t]*)([-+*]|\d+[.)])\s+/.exec(line);
      return marker ? `${marker[1]}${marker[2]} [ ] ${line.slice(marker[0].length)}` : `${line.match(/^[ \t]*/)?.[0] ?? ""}- [ ] ${line.trimStart()}`;
    }
    return line;
  });
  const text = edits.join("\n");
  return {
    text,
    start,
    end,
    selectStart: shiftLinePosition(selectionStart, start, lines, edits),
    selectEnd: shiftLinePosition(selectionEnd, start, lines, edits),
  };
}

function shiftLinePosition(position: number, start: number, original: string[], edited: string[]) {
  let oldStart = start;
  let newStart = start;
  for (const [index, line] of original.entries()) {
    if (position <= oldStart + line.length) {
      return newStart + Math.max(0, position - oldStart + edited[index].length - line.length);
    }
    oldStart += line.length + 1;
    newStart += edited[index].length + 1;
  }
  return position + newStart - oldStart;
}

// Intercept Enter only for a list item or quote outside a fenced block.
export function smartEnter(state: SelectedMarkdown, kind: "lists" | "blockquote"): MarkdownEdit | undefined {
  const { value, selectionStart, selectionEnd } = state;
  if (selectionStart !== selectionEnd) return;
  const start = lineStart(value, selectionStart);
  const end = lineEnd(value, selectionStart);
  const line = value.slice(start, end);
  const quote = kind === "blockquote" ? /^([ \t]*(?:>[ \t]*)+)/.exec(line) : null;
  const marker = kind === "lists" ? /^([ \t]*)([-+*]|\d+[.)])([ \t]+)(?:\[([ xX])\][ \t]+)?/.exec(line) : null;
  const prefix = quote?.[0] ?? marker?.[0];
  if (!prefix || insideFence(value, start)) return;
  const contentStart = start + prefix.length;
  if (selectionStart < contentStart) return;
  if (quote && !line.slice(prefix.length).trim()) {
    return { text: "", start, end: start + prefix.length, selectStart: start, selectEnd: start };
  }
  if (marker && !line.slice(prefix.length).trim()) {
    return { text: "", start, end: start + prefix.length, selectStart: start, selectEnd: start };
  }
  const next = quote
    ? prefix
    : marker![4] !== undefined
      ? `${marker![1]}${incrementListMarker(marker![2])} [ ] `
      : incrementListMarker(marker![0]);
  const left = value.slice(start, selectionStart);
  const right = value.slice(selectionStart, end);
  return {
    text: `${left}\n${next}${right}`,
    start,
    end,
    selectStart: start + left.length + 1 + next.length,
    selectEnd: start + left.length + 1 + next.length,
  };
}

function incrementListMarker(marker: string) {
  return marker.replace(/^([ \t]*)(\d+)([.)])/, (_all, indent, number, punctuation) =>
    `${indent}${Number(number) + 1}${punctuation}`);
}

function insideFence(value: string, offset: number) {
  let fence: { character: string; length: number } | undefined;
  const preceding = value.slice(0, offset);
  for (const line of preceding.split("\n")) {
    const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (!match) continue;
    const [, marker, tail] = match;
    if (!fence) {
      if (marker[0] === "`" && tail.includes("`")) continue;
      fence = { character: marker[0], length: marker.length };
    } else if (marker[0] === fence.character && marker.length >= fence.length && !tail.trim()) {
      fence = undefined;
    }
  }
  return Boolean(fence);
}

function lineStart(value: string, offset: number) {
  return offset ? value.lastIndexOf("\n", offset - 1) + 1 : 0;
}

function lineEnd(value: string, offset: number) {
  const end = value.indexOf("\n", offset);
  return end === -1 ? value.length : end;
}

function strikeRange({ value, selectionStart, selectionEnd }: SelectedMarkdown) {
  const start = lineStart(value, selectionStart);
  const line = value.slice(start, lineEnd(value, selectionEnd));
  for (const match of line.matchAll(/(?<![\\~])~~(?!~{3})(.*?)~~(?!~)/gs)) {
    const from = start + match.index;
    const to = from + match[0].length;
    if (selectionStart >= from && selectionEnd <= to) return { from, to, text: match[1] };
  }
}

function strike(state: SelectedMarkdown): MarkdownEdit {
  const { value, selectionStart: start, selectionEnd: end } = state;
  const wrap = strikeRange(state);
  if (wrap) {
    const offset = (pos: number) => Math.max(wrap.from, Math.min(pos - 2, wrap.to - 4));
    return { start: wrap.from, end: wrap.to, text: wrap.text, selectStart: offset(start), selectEnd: offset(end) };
  }
  const selected = value.slice(start, end);
  const text = selected.trim();
  if (selected && !text) return { text: selected };
  const from = start + selected.indexOf(text);
  return { start: from, end: from + text.length, text: `~~${text}~~`, selectStart: from + 2, selectEnd: from + 2 + text.length };
}

export function horizontalRule({ value, selectionStart, selectionEnd }: SelectedMarkdown): MarkdownEdit {
  // Blank lines avoid turning the previous paragraph into a Setext heading.
  const before = value.slice(0, selectionStart);
  const after = value.slice(selectionEnd);
  const left = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const right = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  const caret = selectionStart + left.length + 5;
  return { text: `${left}---${right}`, selectStart: caret, selectEnd: caret };
}

// Recurse only into emphasis, never into escaped punctuation or code spans.
function plainInline(part: string, depth = 0): string {
  if (depth >= 8) return part;
  return part.replace(/\\.|(`+)(.+?)\1|(?<!\w)(_{1,3})(\S(?:.*?\S)?)\3(?!\w)|(\*{1,3}|~~)(\S(?:.*?\S)?)\5(?!\*)/g,
    (whole, _ticks, code, _underscore, italic, _stars, emphasis) => {
      if (code !== undefined) return code;
      return italic || emphasis ? plainInline(italic ?? emphasis, depth + 1) : whole;
    });
}

export function clearFormatting(state: SelectedMarkdown): MarkdownEdit | undefined {
  const { value, selectionStart, selectionEnd } = state;
  if (fencedCodeRange(state)) return fencedCode(state);
  const collapsed = selectionStart === selectionEnd;
  let start = collapsed ? lineStart(value, selectionStart) : selectionStart;
  let end = collapsed ? lineEnd(value, selectionEnd) : selectionEnd;
  const prefix = /^(?:[ \t]*(?:#{1,6}\s+|>\s*|(?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?))+/;
  while (start && end < value.length && "*_~`".includes(value[start - 1]) && value[start - 1] === value[end]) {
    start--;
    end++;
  }
  const line = lineStart(value, start);
  if (value.slice(line, start).match(prefix)?.[0].length === start - line) start = line;
  const original = value.slice(start, end);
  const text = original.split(/^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n\1$/gm).map((chunk, index) => {
    if (index % 3 === 1) return ""; // Opening marker.
    if (index % 3 === 2) return chunk; // Literal contents of a fenced block.
    return chunk.split("\n").map((part, i) => {
      if (i || start === line) part = part.replace(prefix, "");
      return plainInline(part);
    }).join("\n");
  }).join("");
  if (text === original) return;
  const caret = start + Math.min(selectionStart - start, text.length);
  return { text, start, end, selectStart: collapsed ? caret : start, selectEnd: collapsed ? caret : start + text.length };
}

const listPrefix = /^([ \t]*)(?:[-+*]|\d+[.)])([ \t]+)/;

/** Shift a list item (including its descendants) or a contiguous item selection. */
export function listLevel(state: SelectedMarkdown, outdent: boolean): MarkdownEdit | undefined {
  const { value, selectionStart, selectionEnd } = state;
  const start = lineStart(value, selectionStart);
  let end = selectionEnd > selectionStart && value[selectionEnd - 1] === "\n" ? selectionEnd - 1 : lineEnd(value, selectionEnd);
  const lines = value.slice(start, end).split("\n");
  const first = listPrefix.exec(lines[0]);
  if (!first || insideFence(value, start)) return;
  const depth = first[1].length;
  if (outdent && !depth) return;
  if (lines.some(text => (!listPrefix.test(text) && !/^\s/.test(text)) || text.search(/\S/) < depth)) return;
  while (end < value.length) {
    const next = lineEnd(value, end + 1);
    const child = value.slice(end + 1, next);
    if (child.search(/\S/) <= depth) break;
    lines.push(child);
    end = next;
  }
  let width = first[1].endsWith("\t") ? 1 : Math.min(depth, 2);
  let parent = false;
  for (let pos = start; pos > 0;) {
    const prev = lineStart(value, pos - 1);
    const text = value.slice(prev, pos - 1);
    const match = listPrefix.exec(text);
    if (match && (outdent ? match[1].length < depth : match[1].length <= depth)) {
      width = outdent ? depth - match[1].length : match[0].length - depth;
      parent = width > 0;
      break;
    }
    if (!match && !/^\s+\S/.test(text)) break;
    pos = prev;
  }
  if (!outdent && !parent) return;
  const edits = lines.map(text => outdent ? text.slice(width) : " ".repeat(width) + text);
  return {
    start, end, text: edits.join("\n"),
    selectStart: shiftLinePosition(selectionStart, start, lines, edits),
    selectEnd: shiftLinePosition(selectionEnd, start, lines, edits),
  };
}

function headingPrefix({ value, selectionStart }: SelectedMarkdown) {
  const line = value.slice(lineStart(value, selectionStart), lineEnd(value, selectionStart));
  return /^(#{1,6})(?:[ \t]+|$)/.exec(line);
}

function headingCommand(level: HeadingLevel): Command {
  return { label: `Heading ${level}`, level, edit: (state) => heading(state, level) };
}

function heading(textarea: SelectedMarkdown, level: HeadingLevel): MarkdownEdit {
  const { value, selectionStart, selectionEnd } = textarea;
  const start = lineStart(value, selectionStart);
  const prefix = headingPrefix(textarea);
  const end = start + (prefix?.[0].length ?? 0);
  const marker = prefix?.[1].length === level ? "" : `${"#".repeat(level)} `;
  const shift = (offset: number) => Math.max(offset - end, 0) + start + marker.length;
  return { text: marker, start, end, selectStart: shift(selectionStart), selectEnd: shift(selectionEnd) };
}

function inlineCodeRange({ value, selectionStart, selectionEnd }: SelectedMarkdown) {
  if (selectionStart === selectionEnd
    && value.slice(selectionStart - 1, selectionStart + 1) === "``"
    && value[selectionStart - 2] !== "`" && value[selectionStart + 1] !== "`") {
    return { from: selectionStart - 1, to: selectionStart + 1, content: "" };
  }
  const start = lineStart(value, selectionStart);
  const line = value.slice(start, lineEnd(value, selectionEnd));
  const runs = [...line.matchAll(/`+/g)];
  for (let index = 0; index < runs.length; index++) {
    const open = runs[index];
    const closeIndex = runs.findIndex((run, candidate) =>
      candidate > index && run[0].length === open[0].length);
    if (closeIndex < 0) continue;
    const close = runs[closeIndex];
    const from = start + open.index;
    const to = start + close.index + close[0].length;
    const content = value.slice(from + open[0].length, start + close.index);
    if (!/\n[ \t]*\n/.test(content) && selectionStart >= from + open[0].length && selectionEnd <= start + close.index) {
      return { from, to, content };
    }
    index = closeIndex;
  }
}

function backtickLength(text: string, minimum: number) {
  const longest = text.match(/`+/g)?.reduce((length, run) => Math.max(length, run.length), 0) ?? 0;
  return Math.max(minimum, longest + 1);
}

function inlineCode(textarea: SelectedMarkdown): MarkdownEdit | undefined {
  const { selectionStart: start, selectionEnd: end, value } = textarea;
  const range = inlineCodeRange(textarea);
  if (range) {
    const pad = /^ (?! +$).* $/s.test(range.content) ? 1 : 0;
    const content = range.content.slice(pad, range.content.length - pad);
    const markerLength = (range.to - range.from - range.content.length) / 2;
    const shift = (offset: number) => range.from + Math.max(0,
      Math.min(content.length, offset - range.from - markerLength - pad));
    return { text: content, start: range.from, end: range.to, selectStart: shift(start), selectEnd: shift(end) };
  }
  const text = value.slice(start, end);
  if (/\n[ \t]*\n/.test(text)) return;
  const ticks = "`".repeat(backtickLength(text, 1));
  const pad = /^`|`$|^ (?! +$).* $/s.test(text) ? " " : "";
  const innerStart = start + ticks.length + pad.length;
  return { text: `${ticks}${pad}${text}${pad}${ticks}`, start, end, selectStart: innerStart, selectEnd: innerStart + text.length };
}

function fencedCodeRange({ value, selectionStart, selectionEnd }: SelectedMarkdown) {
  // Match complete fenced blocks, skipping shorter runs inside their contents.
  let open: { marker: string; from: number; start: number } | undefined;
  for (const match of value.matchAll(/^ {0,3}(`{3,}|~{3,})([^\n]*)$/gm)) {
    const [, marker, tail] = match;
    if (!open) {
      if (marker[0] === "`" && tail.includes("`")) continue;
      open = { marker, from: match.index, start: match.index + match[0].length + 1 };
    } else if (marker[0] === open.marker[0] && marker.length >= open.marker.length && !tail.trim()) {
      const end = Math.max(open.start, match.index - 1);
      if (open.start <= selectionStart && selectionEnd <= end) {
        return { ...open, end, to: match.index + match[0].length };
      }
      open = undefined;
    }
  }
}

function fencedCode(textarea: SelectedMarkdown): MarkdownEdit {
  const { selectionStart, selectionEnd, value } = textarea;
  const range = fencedCodeRange(textarea);
  if (range) {
    const content = value.slice(range.start, range.end);
    const shift = (offset: number) => offset - range.start + range.from;
    return { text: content, start: range.from, end: range.to, selectStart: shift(selectionStart), selectEnd: shift(selectionEnd) };
  }
  const start = lineStart(value, selectionStart);
  const last = selectionEnd > start && value[selectionEnd - 1] === "\n" ? selectionEnd - 1 : selectionEnd;
  const end = lineEnd(value, last);
  const text = value.slice(start, end);
  const fence = "`".repeat(backtickLength(text, 3));
  const shift = (offset: number) => Math.min(offset, end) + fence.length + 1;
  return { text: `${fence}\n${text}\n${fence}`, start, end, selectStart: shift(selectionStart), selectEnd: shift(selectionEnd) };
}

export function destination(url: string | URL, image: boolean) {
  const text = String(url).trim();
  if (!text || /[\u0000-\u001f\u007f]/.test(text)) return null;
  const scheme = /^[a-z][a-z\d+.-]*:/i.exec(text)?.[0].toLowerCase();
  const allowed = image ? ["https:", "http:"] : ["https:", "http:", "mailto:"];
  if (scheme && !allowed.includes(scheme)) return null;
  if (scheme || text.startsWith("//")) {
    try {
      new URL(text, "https://example.com");
    } catch {
      return null;
    }
  }
  return text.replace(/[\s()<>"\\]/gu, (character) =>
    character === "(" ? "%28" : character === ")" ? "%29" : encodeURIComponent(character))
    .replace(/&(?=(?:#[x\d]|[a-z])\w*;)/gi, "\\&");
}

export function escapeLabel(label: string) {
  return label.replace(/\r\n?|\n/g, " ").replace(/[\\[\]*_`<>&!]/g, "\\$&");
}

export function resourceMarkup(url: string, label: string, image: boolean) {
  return `${image ? "!" : ""}[${escapeLabel(label)}](${url})`;
}

export function resourceAt(state: SelectedMarkdown, image: boolean) {
  const { value, selectionStart, selectionEnd } = state;
  const start = lineStart(value, selectionStart);
  const line = value.slice(start, lineEnd(value, selectionEnd));
  for (const resource of inlineResources(line)) {
    if (resource.image !== image || start + resource.start > selectionStart || start + resource.end < selectionEnd) continue;
    return {
      start: start + resource.start, end: start + resource.end,
      labelStart: start + resource.labelStart, labelEnd: start + resource.labelEnd,
      urlStart: start + resource.urlStart, urlEnd: start + resource.urlEnd,
    };
  }
}

function* inlineResources(line: string) {
  // Skip escaped punctuation and keep track of balanced brackets in link labels.
  const brackets: number[] = [];
  const tokens = /\\[!-\/:-@[-`{-~]|[[\]]/g;
  let token;
  while ((token = tokens.exec(line))) {
    if (token[0] === "[") {
      brackets.push(token.index);
      continue;
    }
    if (token[0] !== "]") continue;
    const open = brackets.pop();
    if (open === undefined || line[token.index + 1] !== "(") continue;
    const image = line[open - 1] === "!" && line[open - 2] !== "\\";
    const target = linkTarget(line, token.index + 2);
    if (!target) continue;
    tokens.lastIndex = target.close + 1;
    yield {
      image, start: open - Number(image), end: tokens.lastIndex, labelStart: open + 1, labelEnd: token.index,
      urlStart: target.start, urlEnd: target.end,
    };
  }
}

/** Count source words, excluding task markers and inline destinations (including data URLs). */
export function metrics(value: string) {
  let words = 0, images = 0;
  for (const line of value.split("\n")) {
    let text = "", offset = 0;
    if (line.includes("](")) for (const resource of inlineResources(line)) {
      if (resource.image) images++;
      text += line.slice(offset, resource.labelEnd) + " ";
      offset = resource.end;
    }
    text += line.slice(offset);
    words += text.replace(taskMarker, "").match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
  }
  return { words, images };
}

export function pasteLink(state: SelectedMarkdown, url: string): MarkdownEdit {
  const { value, selectionStart, selectionEnd } = state;
  const target = resourceAt(state, false);
  if (target && ((selectionStart >= target.labelStart && selectionEnd <= target.labelEnd)
    || (selectionStart === target.start && selectionEnd === target.end))) {
    const caret = target.end + url.length - (target.urlEnd - target.urlStart);
    return { text: url, start: target.urlStart, end: target.urlEnd, selectStart: caret, selectEnd: caret };
  }
  return { text: resourceMarkup(url, value.slice(selectionStart, selectionEnd), false) };
}

function linkTarget(line: string, offset: number) {
  const start = offset + (/^[ \t]*/.exec(line.slice(offset))?.[0].length ?? 0);
  let end = start;
  if (line[start] === "<") {
    const target = /^<(?:\\[<>\\]|[^<>\n])*>/.exec(line.slice(start));
    if (!target) return;
    end += target[0].length;
  } else {
    let depth = 0;
    for (; end < line.length; end++) {
      const character = line[end];
      if (/\s/.test(character) || (character === ")" && depth === 0)) break;
      if (character === "\\" && /[()\\]/.test(line[end + 1] ?? "")) end++;
      else if (character === "(") depth++;
      else if (character === ")") depth--;
    }
    if (depth !== 0) return;
  }
  const tail = /^(?:[ \t]+(?:"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\((?:\\.|[^()\\\n])*\)))?[ \t]*\)/.exec(line.slice(end));
  if (tail) return { start, end, close: end + tail[0].length - 1 };
}
