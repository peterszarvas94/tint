import {
  getActiveFormats, toggleBold, toggleItalic, toggleBulletList, toggleNumberedList, toggleQuote,
} from "markdown-actions";

export const commands = {
  bold: { label: "Bold", run: toggleBold, format: "bold" },
  italic: { label: "Italic", run: toggleItalic, format: "italic" },
  h1: { label: "Heading 1", level: 1 },
  h2: { label: "Heading 2", level: 2 },
  h3: { label: "Heading 3", level: 3 },
  h4: { label: "Heading 4", level: 4 },
  h5: { label: "Heading 5", level: 5 },
  h6: { label: "Heading 6", level: 6 },
  bulletList: { label: "Bulleted list", run: toggleBulletList, format: "bullet-list" },
  orderedList: { label: "Numbered list", run: toggleNumberedList, format: "numbered-list" },
  blockquote: { label: "Block quote", run: toggleQuote, format: "quote" },
  code: { label: "Inline code", edit: inlineCode, active: inlineCodeRange },
  codeBlock: { label: "Code block", edit: fencedCode, active: fencedCodeRange },
  link: { label: "Insert link", dialog: true },
  image: { label: "Insert image", dialog: true },
  undo: { label: "Undo", history: true },
  redo: { label: "Redo", history: true },
};

export function activeCommands(textarea) {
  const formats = getActiveFormats(textarea);
  const level = headingPrefix(textarea)?.[1].length;
  return Object.fromEntries(Object.entries(commands).map(([name, command]) => [
    name,
    command.level ? command.level === level
      : command.active ? Boolean(command.active(textarea))
      : formats.includes(command.format),
  ]));
}

function lineStart(value, offset) {
  return offset ? value.lastIndexOf("\n", offset - 1) + 1 : 0;
}

function lineEnd(value, offset) {
  const end = value.indexOf("\n", offset);
  return end === -1 ? value.length : end;
}

function headingPrefix({ value, selectionStart }) {
  const line = value.slice(lineStart(value, selectionStart), lineEnd(value, selectionStart));
  return /^(#{1,6})(?:[ \t]+|$)/.exec(line);
}

export function heading(textarea, replace, level) {
  const { value, selectionStart, selectionEnd, selectionDirection } = textarea;
  const start = lineStart(value, selectionStart);
  const prefix = headingPrefix(textarea);
  const end = start + (prefix?.[0].length ?? 0);
  const marker = prefix?.[1].length === level ? "" : `${"#".repeat(level)} `;
  const shift = (offset) => Math.max(offset - end, 0) + start + marker.length;
  return replace(marker, start, end, shift(selectionStart), shift(selectionEnd), selectionDirection);
}

function inlineCodeRange({ value, selectionStart, selectionEnd }) {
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

function backtickLength(text, minimum) {
  const longest = text.match(/`+/g)?.reduce((length, run) => Math.max(length, run.length), 0) ?? 0;
  return Math.max(minimum, longest + 1);
}

function inlineCode(textarea, replace) {
  const { selectionStart: start, selectionEnd: end, selectionDirection, value } = textarea;
  const range = inlineCodeRange(textarea);
  if (range) {
    const pad = /^ (?! +$).* $/s.test(range.content) ? 1 : 0;
    const content = range.content.slice(pad, range.content.length - pad);
    const markerLength = (range.to - range.from - range.content.length) / 2;
    const shift = (offset) => range.from + Math.max(0,
      Math.min(content.length, offset - range.from - markerLength - pad));
    return replace(content, range.from, range.to, shift(start), shift(end), selectionDirection);
  }
  const text = value.slice(start, end);
  if (/\n[ \t]*\n/.test(text)) return false;
  const ticks = "`".repeat(backtickLength(text, 1));
  const pad = /^`|`$|^ (?! +$).* $/s.test(text) ? " " : "";
  const innerStart = start + ticks.length + pad.length;
  return replace(`${ticks}${pad}${text}${pad}${ticks}`, start, end, innerStart, innerStart + text.length, selectionDirection);
}

function fencedCodeRange({ value, selectionStart, selectionEnd }) {
  // Match complete fenced blocks, skipping shorter runs inside their contents.
  let open;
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

function fencedCode(textarea, replace) {
  const { selectionStart, selectionEnd, selectionDirection, value } = textarea;
  const range = fencedCodeRange(textarea);
  if (range) {
    const content = value.slice(range.start, range.end);
    const shift = (offset) => offset - range.start + range.from;
    return replace(content, range.from, range.to, shift(selectionStart), shift(selectionEnd), selectionDirection);
  }
  const start = lineStart(value, selectionStart);
  const last = selectionEnd > start && value[selectionEnd - 1] === "\n" ? selectionEnd - 1 : selectionEnd;
  const end = lineEnd(value, last);
  const text = value.slice(start, end);
  const fence = "`".repeat(backtickLength(text, 3));
  const shift = (offset) => Math.min(offset, end) + fence.length + 1;
  return replace(`${fence}\n${text}\n${fence}`, start, end, shift(selectionStart), shift(selectionEnd), selectionDirection);
}

export function destination(url, image) {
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

export function resourceMarkup(url, label, image) {
  const text = label.replace(/\r\n?|\n/g, " ").replace(/[\\[\]*_`<>&!]/g, "\\$&");
  return `${image ? "!" : ""}[${text}](${url})`;
}
