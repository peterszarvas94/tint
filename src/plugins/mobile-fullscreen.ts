import type { TintPlugin, TintPluginMap } from "../types.js";

const template = document.createElement("template");
template.innerHTML = `
  <div class="mobile-preview" part="mobile-preview" hidden>
    <pre class="preview-text"></pre>
    <button class="mobile-button mobile-edit" type="button" aria-haspopup="dialog"
      aria-controls="fullscreen"></button>
  </div>
  <dialog class="fullscreen" id="fullscreen" part="fullscreen" aria-labelledby="fullscreen-title">
    <header class="fullscreen-header">
      <h1 id="fullscreen-title"></h1>
      <form method="dialog"><button class="mobile-button" type="submit"></button></form>
    </header>
  </dialog>
`;

export const mobileFullscreenPlugin: TintPlugin<TintPluginMap["mobileFullscreen"]> & { name: string } = {
  name: "mobileFullscreen",
  labels: { edit: "Edit", done: "Done", editNamed: "{edit}: {name}", noTextYet: "No text yet" },
  setup(ctx) {
    const { editor, root, frame, toolbar, surface, t, signal } = ctx;
    const nodes = template.content.cloneNode(true) as DocumentFragment;
    const preview = nodes.querySelector<HTMLElement>(".mobile-preview")!;
    const text = preview.querySelector("pre")!;
    const edit = preview.querySelector("button")!;
    const dialog = nodes.querySelector("dialog")!;
    frame.before(preview);
    root.append(dialog);
    const view = editor.ownerDocument.defaultView;
    // A touch device can report a fine primary pointer when a mouse is attached.
    const width = "(width < 640px)";
    const query = view?.matchMedia(view.navigator.maxTouchPoints ? width : `${width} and (pointer: coarse)`);
    const viewport = view?.visualViewport;
    const mobile = () => !signal.aborted && !!query?.matches;

    function syncPreview() {
      if (preview.hidden || dialog.open) return;
      const value = editor.value || editor.placeholder || t("noTextYet");
      if (text.textContent !== value) text.textContent = value;
    }

    function refresh() {
      const name = surface.getAttribute("aria-label") ?? t("markdown");
      dialog.querySelector("h1")!.textContent = name;
      dialog.querySelector("button")!.textContent = t("done");
      edit.textContent = t("edit");
      edit.setAttribute("aria-label", t("editNamed", { edit: t("edit"), name }));
      syncPreview();
    }

    function position() {
      if (!viewport || !dialog.open) return;
      Object.assign(dialog.style, {
        left: `${viewport.offsetLeft}px`, top: `${viewport.offsetTop}px`,
        width: `${viewport.width}px`, height: `${viewport.height}px`,
      });
    }

    function open(options?: FocusOptions) {
      if (!mobile() || !ctx.isEditable() || dialog.open || !frame.hidden) return;
      const { selectionStart, selectionEnd, selectionDirection } = editor;
      ctx.withInternalFocus(() => {
        frame.hidden = false;
        frame.append(toolbar);
        dialog.append(frame);
        surface.autofocus = true;
        dialog.showModal();
        surface.autofocus = false;
        if (!dialog.open || !editor.isConnected) return;
        position();
        surface.focus(options);
        editor.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
      });
      ctx.syncForm();
    }

    function restore() {
      if (dialog.open || frame.parentElement !== dialog) return;
      const { selectionStart, selectionEnd, selectionDirection } = editor;
      ctx.withInternalFocus(() => {
        editor.getPlugin("find")?.close();
        frame.hidden = mobile();
        frame.prepend(toolbar);
        preview.after(frame);
        editor.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
        dialog.removeAttribute("style");
      });
      syncPreview();
      ctx.syncForm();
      if (editor.isConnected) ctx.commitChange();
    }

    function close() {
      if (dialog.open) {
        for (const other of root.querySelectorAll("dialog[open]")) {
          if (other !== dialog) (other as HTMLDialogElement).close();
        }
        dialog.close();
      }
      restore();
    }

    function sync() {
      const wasOpen = dialog.open;
      preview.hidden = !mobile();
      edit.disabled = !ctx.isEditable();
      if (wasOpen && (!mobile() || edit.disabled)) close();
      frame.hidden = mobile() && !dialog.open;
      syncPreview();
      if (wasOpen && !mobile() && ctx.isEditable()) surface.focus({ preventScroll: true });
    }
    edit.addEventListener("click", () => open());
    dialog.addEventListener("close", restore);
    dialog.querySelector("form")!.addEventListener("submit", event => event.stopPropagation());
    query?.addEventListener("change", () => { sync(); ctx.syncForm(); }, { signal });
    viewport?.addEventListener("resize", position, { signal });
    viewport?.addEventListener("scroll", position, { signal });
    return {
      api: { open, close, isOpen: () => dialog.open },
      refresh, editableChanged: sync, contentChanged: syncPreview,
      validationAnchor: () => frame.hidden && !edit.disabled ? edit : undefined,
      focus(options) {
        if (!frame.hidden) return false;
        open(options);
        return true;
      },
      destroy() {
        close();
        frame.hidden = false;
        preview.remove();
        dialog.remove();
      },
    };
  },
};
