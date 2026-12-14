import { destination, pasteLink } from "../commands.js";
import type { TintPlugin, TintPluginMap } from "../types.js";
import { bindDrop, imageFile, resourceDialog } from "./resource.js";

export const linkPlugin: TintPlugin<TintPluginMap["link"]> & { name: string } = {
  name: "link",
  defaultEnabled: true,
  labels: {
    insertLink: "Insert link", editLink: "Edit link", linkUrl: "URL", linkText: "Link text",
    linkUrlPlaceholder: "", linkTextPlaceholder: "", invalidLinkUrl: "Enter a valid URL.",
  },
  shortcuts: { link: "Mod+k" },
  commands: {
    link: {
      label: "Insert link", icon: "link", dialog: true,
      execute(editor, url) {
        const api = editor.getPlugin("link");
        if (!api) return false;
        return url === undefined ? api.openDialog() : api.insertLink(url, editor.getSelectedText());
      },
    },
  },
  setup(ctx) {
    const { editor, surface, signal } = ctx;
    const { dialog, openDialog, closeDialog, insert, refresh } = resourceDialog(ctx, "link");
    surface.addEventListener("paste", event => {
      const data = event.clipboardData;
      if (!data || event.defaultPrevented || !ctx.canInsert() || imageFile(data)) return;
      const text = data.getData("text/plain").trim();
      if (editor.selectionStart === editor.selectionEnd || /\s/.test(text) || !/^(?:https?:\/\/|mailto:)/i.test(text)) return;
      const url = destination(text, false);
      if (!url) return;
      event.preventDefault();
      const edit = pasteLink(editor, url);
      ctx.replace(edit.text, edit);
    }, { signal });
    bindDrop(ctx);
    return {
      api: { openDialog, closeDialog, insertLink: insert },
      blocksEditing: () => dialog.open,
      refresh, reset: closeDialog,
      editableChanged() { if (!ctx.isEditable()) closeDialog(); },
    };
  },
};
