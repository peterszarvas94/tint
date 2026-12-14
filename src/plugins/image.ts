import { destination, resourceMarkup } from "../commands.js";
import type { TintImageApi, TintImageUpload, TintPlugin } from "../types.js";
import { bindDrop, imageFile, resourceDialog } from "./resource.js";

type ImageStatus = "uploading" | "readingImage" | "uploadFailed";

function inlineImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const source = document.createElement("template");
source.innerHTML = `
  <div class="image-source">
    <label>
      <span data-field-label></span>
      <span class="file-control">
        <span class="file-button"></span>
        <span class="file-name" aria-hidden="true"></span>
        <input type="file" name="file" accept="image/*" autofocus>
      </span>
    </label>
    <span class="source-divider"></span>
  </div>
`;

export const imagePlugin: TintPlugin<TintImageApi> & { name: string } = {
  name: "image",
  defaultEnabled: true,
  labels: {
    insertImage: "Insert image", editImage: "Edit image", imageUrl: "Image URL", altText: "Alt text",
    chooseImageFile: "Image file", chooseFile: "Choose File", noFileChosen: "No file chosen",
    orPasteUrl: "or paste URL", imageUrlPlaceholder: "", altTextPlaceholder: "",
    invalidImageUrl: "Enter a valid image URL.", invalidImageFile: "Choose an image file.",
    invalidUploadUrl: "Image upload must return a relative or HTTP(S) URL.",
    uploadFailed: "Could not insert image. Try again.", uploading: "Uploading image…", readingImage: "Reading image…",
  },
  commands: {
    image: {
      label: "Insert image", icon: "image", dialog: true,
      execute(editor, url) {
        const api = editor.getPlugin("image");
        if (!api) return false;
        return url === undefined ? api.openDialog() : api.insertImage(url, editor.getSelectedText());
      },
    },
  },
  setup(ctx) {
    const { editor, surface, signal, t } = ctx;
    const resource = resourceDialog(ctx, "image");
    const { dialog, url, label, submit } = resource;
    resource.title.after(source.content.cloneNode(true));
    url.autofocus = false;
    const input = dialog.querySelector<HTMLInputElement>('[type="file"]')!;
    const fileName = dialog.querySelector<HTMLElement>(".file-name")!;
    const status = dialog.querySelector<HTMLElement>('[role="status"]')!;
    let statusKey: ImageStatus | undefined;
    let background: { key: ImageStatus; name: string } | undefined;
    function showProgress(key?: ImageStatus, name = "") {
      background = key ? { key, name } : undefined;
      ctx.setMetric("upload", key ? t(key, { name }) : "");
    }
    let override: TintImageUpload | undefined;
    let sequence = 0;
    const getUpload = () => override ?? editor.onImageUpload;

    function setStatus(key?: ImageStatus) {
      statusKey = key;
      const name = input.files?.[0]?.name;
      status.textContent = key ? t(key, { name: name ?? "" }) : "";
      fileName.textContent = name || t("noFileChosen");
    }

    function refresh() {
      resource.refresh();
      dialog.querySelector("[data-field-label]")!.textContent = t("chooseImageFile");
      dialog.querySelector(".file-button")!.textContent = t("chooseFile");
      dialog.querySelector(".source-divider")!.textContent = t("orPasteUrl");
      if (input.validity.customError) input.setCustomValidity(t("invalidImageFile"));
      setStatus(statusKey);
      if (background) showProgress(background.key, background.name);
    }

    function busy(value: boolean) {
      input.disabled = url.disabled = label.disabled = submit.disabled = value;
    }

    function reset() {
      sequence++;
      resource.closeDialog();
      input.value = "";
      input.setCustomValidity("");
      busy(false);
      setStatus();
      showProgress();
    }

    async function upload(file: File, fromDialog = false) {
      if (signal.aborted || (fromDialog ? !ctx.isEditable() || !dialog.open : !ctx.canInsert())) return false;
      const { value, selectionStart, selectionEnd } = editor;
      const alt = fromDialog ? label.value : file.name;
      const attempt = ++sequence;
      let failed = false;
      const current = () => !signal.aborted && attempt === sequence && editor.value === value
        && (fromDialog ? dialog.open && ctx.isEditable() : ctx.canInsert());
      try {
        if (!/^image\/[\w.+-]+$/i.test(file.type)) throw new TypeError(t("invalidImageFile"));
        const handler = getUpload();
        if (fromDialog) {
          busy(true);
          setStatus(handler ? "uploading" : "readingImage");
        } else showProgress(handler ? "uploading" : "readingImage", file.name);
        const result = handler ? await handler(file) : await inlineImage(file);
        if (!current() || (!fromDialog && (selectionStart !== editor.selectionStart || selectionEnd !== editor.selectionEnd))) return false;
        const safe = typeof result === "string" || result instanceof URL
          ? (handler ? destination(result, true) : String(result)) : null;
        if (!safe) throw new TypeError(t("invalidUploadUrl"));
        if (fromDialog) return resource.finish(safe, alt);
        return ctx.replace(resourceMarkup(safe, alt, true), { start: selectionStart, end: selectionEnd }, false);
      } catch (error) {
        if (current()) {
          failed = true;
          if (fromDialog) setStatus("uploadFailed");
          editor.dispatchEvent(new CustomEvent("imageuploaderror", { detail: error, bubbles: true, composed: true }));
        }
        return false;
      } finally {
        if (fromDialog && attempt === sequence) busy(false);
        if (!fromDialog && attempt === sequence) showProgress(failed ? "uploadFailed" : undefined, file.name);
      }
    }

    dialog.addEventListener("input", event => {
      input.setCustomValidity("");
      if (event.target === url && url.value) input.value = "";
      if (event.target === input && input.files?.length) url.value = "";
      url.required = !input.files?.length;
      setStatus();
    });
    dialog.addEventListener("submit", event => {
      const file = input.files?.[0];
      if (!file) return;
      event.preventDefault();
      if (input.disabled) return;
      if (!/^image\/[\w.+-]+$/i.test(file.type)) {
        input.setCustomValidity(t("invalidImageFile"));
        input.reportValidity();
        return;
      }
      void upload(file, true);
    }, { capture: true });

    const insertImageFile = (file: File) => upload(file);
    surface.addEventListener("paste", event => {
      if (!event.clipboardData || event.defaultPrevented || !ctx.canInsert()) return;
      const file = imageFile(event.clipboardData);
      if (!file) return;
      event.preventDefault();
      void insertImageFile(file);
    }, { signal });
    bindDrop(ctx, insertImageFile);

    return {
      api: {
        insertImage: resource.insert,
        insertImageFile,
        getUpload,
        setUpload(handler) { override = handler; },
        unsetUpload() { override = undefined; },
        openDialog() {
          if (signal.aborted || !ctx.canInsert()) return false;
          reset();
          refresh();
          return resource.openDialog();
        },
        closeDialog: resource.closeDialog,
      },
      blocksEditing: () => dialog.open,
      refresh, reset,
      contentChanged() { if (background?.key === "uploadFailed") showProgress(); },
      editableChanged() { if (!ctx.isEditable()) reset(); },
    };
  },
};
