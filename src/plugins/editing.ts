import { clearFormatting, formatActive, formats, horizontalRule, listLevel, smartEnter, type FormatName } from "../commands.js";
import type { TintPlugin, TintPluginCommand } from "../types.js";

function commands(...names: FormatName[]) {
  return Object.fromEntries(names.map(name => [name, {
    label: formats[name].label,
    icon: name,
    isActive: editor => formatActive(name, editor),
    execute(editor, _arg, ctx) {
      const edit = formats[name].edit(editor);
      return edit ? ctx.replace(edit.text, edit) : false;
    },
  } satisfies TintPluginCommand]));
}

export const editingPlugins: (TintPlugin & { name: string })[] = [
  {
    name: "inlineFormatting", defaultEnabled: true,
    commands: commands("bold", "italic", "strike", "code", "codeBlock"),
    shortcuts: { bold: "Mod+B", italic: "Mod+I", strike: "Mod+Shift+X", code: "Mod+E" },
  },
  {
    name: "headings", defaultEnabled: true,
    labels: { headingMark: "H{level}" },
    commands: commands("h1", "h2", "h3", "h4", "h5", "h6"),
  },
  {
    name: "lists", defaultEnabled: true,
    commands: {
      ...commands("bulletList", "orderedList", "taskList"),
      indent: { label: "Indent list", icon: "indent", execute: (editor, _, ctx) => {
        const edit = listLevel(editor, false);
        return !!edit && ctx.replace(edit.text, edit);
      } },
      outdent: { label: "Outdent list", icon: "outdent", execute: (editor, _, ctx) => {
        const edit = listLevel(editor, true);
        return !!edit && ctx.replace(edit.text, edit);
      } },
    },
    shortcuts: { indent: "Mod+]", outdent: "Mod+[", orderedList: "Mod+Shift+7", bulletList: "Mod+Shift+8" },
    onTab: listLevel,
    onEnter: state => smartEnter(state, "lists"),
  },
  {
    name: "blockquote", defaultEnabled: true,
    commands: commands("blockquote"),
    onEnter: state => smartEnter(state, "blockquote"),
  },
  {
    name: "horizontalRule", defaultEnabled: true,
    commands: {
      horizontalRule: { label: "Horizontal rule", icon: "horizontalRule", execute(editor, _, ctx) {
        const edit = horizontalRule(editor);
        return ctx.replace(edit.text, edit);
      } },
    },
  },
  {
    name: "clearFormatting", defaultEnabled: true,
    commands: {
      clearFormatting: { label: "Clear formatting", icon: "clearFormatting", execute(editor, _, ctx) {
        const edit = clearFormatting(editor);
        return !!edit && ctx.replace(edit.text, edit);
      } },
    },
  },
  {
    name: "history", defaultEnabled: true,
    commands: {
      undo: { label: "Undo", icon: "undo", isEnabled: editor => editor.canUndo, execute: (_, __, ctx) => ctx.restoreHistory("undo") },
      redo: { label: "Redo", icon: "redo", isEnabled: editor => editor.canRedo, execute: (_, __, ctx) => ctx.restoreHistory("redo") },
    },
    shortcuts: { undo: "Mod+z", redo: ["Mod+Shift+z", "Ctrl+y"] },
  },
];
