import { destination, escapeLabel, resourceAt, resourceMarkup } from "../commands.js";
import type { ReplacementRange, TintPluginContext } from "../types.js";

const template = document.createElement("template");
template.innerHTML = `
  <dialog part="dialog">
    <form method="dialog">
      <h1></h1>
      <label><span></span><input name="url" required autofocus inputmode="url"
        autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false"></label>
      <label><span></span><input name="label"></label>
      <p class="upload-status" role="status"></p>
      <div class="dialog-actions">
        <button type="button" value="cancel"></button>
        <button type="submit" value="insert"></button>
      </div>
    </form>
  </dialog>
`;

/** Shared URL and text controls. Each plugin owns its dialog and any extra fields. */
export function resourceDialog(ctx: TintPluginContext, kind: "image" | "link") {
  const { editor, root, t, signal } = ctx;
  const image = kind === "image";
  const dialog = template.content.firstElementChild!.cloneNode(true) as HTMLDialogElement;
  const title = dialog.querySelector("h1")!;
  title.id = `${kind}-title`;
  dialog.setAttribute("aria-labelledby", title.id);
  const url = dialog.querySelector<HTMLInputElement>('[name="url"]')!;
  const label = dialog.querySelector<HTMLInputElement>('[name="label"]')!;
  const cancel = dialog.querySelector<HTMLButtonElement>('[value="cancel"]')!;
  const submit = dialog.querySelector<HTMLButtonElement>('[value="insert"]')!;
  const invalid = () => url.setCustomValidity(t(image ? "invalidImageUrl" : "invalidLinkUrl"));
  let range: ReplacementRange;
  let editing: ReturnType<typeof resourceAt>;
  let originalUrl = "", originalLabel = "";
  let positioning: AbortController | undefined;

  function refresh() {
    title.textContent = t(editing ? (image ? "editImage" : "editLink") : (image ? "insertImage" : "insertLink"));
    url.placeholder = t(image ? "imageUrlPlaceholder" : "linkUrlPlaceholder");
    label.placeholder = t(image ? "altTextPlaceholder" : "linkTextPlaceholder");
    url.previousElementSibling!.textContent = t(image ? "imageUrl" : "linkUrl");
    label.previousElementSibling!.textContent = t(image ? "altText" : "linkText");
    cancel.textContent = t("cancel");
    submit.textContent = t(editing ? "save" : "insert");
    if (url.validity.customError) invalid();
  }

  function openDialog() {
    if (signal.aborted || !ctx.canInsert()) return false;
    editing = resourceAt(editor, image);
    range = {
      start: editing?.start ?? editor.selectionStart, end: editing?.end ?? editor.selectionEnd,
      direction: editor.selectionDirection,
    };
    originalUrl = editing ? editor.value.slice(editing.urlStart, editing.urlEnd).replace(/^<(.*)>$/, "$1").replace(/\\([\\()&])/g, "$1") : "";
    originalLabel = editing ? editor.value.slice(editing.labelStart, editing.labelEnd).replace(/\\([\\[\]*_`<>&!])/g, "$1")
      : editor.getSelectedText().replace(/\n/g, " ");
    url.value = originalUrl;
    url.required = true;
    url.setCustomValidity("");
    label.value = originalLabel;
    refresh();
    root.append(dialog);
    dialog.showModal();
    if (!dialog.open) return false;
    if (editing) url.focus();
    positioning?.abort();
    positioning = new AbortController();
    const options = { signal: positioning.signal };
    const view = editor.ownerDocument.defaultView;
    const position = () => positionDialog(ctx, dialog);
    view?.visualViewport?.addEventListener("resize", position, options);
    view?.visualViewport?.addEventListener("scroll", position, options);
    view?.addEventListener("resize", position, options);
    view?.addEventListener("scroll", position, { ...options, capture: true });
    position();
    view?.requestAnimationFrame(position);
    return true;
  }

  function closeDialog() {
    positioning?.abort();
    if (dialog.open) dialog.close();
    dialog.remove();
    dialog.removeAttribute("style");
  }

  function insert(value: string | URL, text = "") {
    if (signal.aborted || !ctx.canInsert()) return false;
    const safe = value == null ? null : destination(value, image);
    return !!safe && ctx.replace(resourceMarkup(safe, text || (image ? "" : String(value).trim()), image));
  }

  function finish(safe: string, text: string) {
    if (!dialog.open || signal.aborted || !ctx.isEditable()) return false;
    let markup = resourceMarkup(safe, text, image);
    if (editing) {
      // Preserve the original title, spacing and formatting of an unchanged label.
      const { start, labelStart, labelEnd, urlStart, urlEnd, end } = editing;
      const label = text === originalLabel ? editor.value.slice(labelStart, labelEnd) : escapeLabel(text);
      markup = editor.value.slice(start, labelStart) + label + editor.value.slice(labelEnd, urlStart)
        + safe + editor.value.slice(urlEnd, end);
    }
    closeDialog();
    return ctx.replace(markup, range);
  }

  cancel.addEventListener("click", closeDialog);
  dialog.addEventListener("close", () => { if (!dialog.open) closeDialog(); });
  url.addEventListener("invalid", () => { if (url.validity.valueMissing) invalid(); });
  dialog.addEventListener("input", event => {
    event.stopPropagation();
    url.setCustomValidity("");
  });
  dialog.addEventListener("submit", event => {
    event.stopPropagation();
    if (event.defaultPrevented) return;
    event.preventDefault();
    if (!ctx.isEditable() || !dialog.open) return;
    const text = url.value.trim();
    const safe = editing && text === originalUrl ? editor.value.slice(editing.urlStart, editing.urlEnd) : destination(text, image);
    if (safe === null) {
      invalid();
      url.reportValidity();
      return;
    }
    finish(safe, label.value || (image || editing ? "" : text));
  });
  signal.addEventListener("abort", closeDialog);
  return { dialog, url, label, title, submit, refresh, openDialog, closeDialog, insert, finish };
}

function positionDialog({ editor, frame }: TintPluginContext, dialog: HTMLDialogElement) {
  const win = editor.ownerDocument.defaultView;
  if (!dialog.open || !win) return;
  if (!win.matchMedia("(width < 640px), (pointer: coarse) and (height < 500px)").matches) {
    dialog.removeAttribute("style");
    return;
  }
  const viewport = win.visualViewport;
  const x = viewport?.offsetLeft ?? 0;
  const y = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? win.innerWidth;
  const height = viewport?.height ?? win.innerHeight;
  const anchor = frame.closest(":modal") ?? editor;
  const rect = anchor.getBoundingClientRect();
  let left = Math.max(x, rect.left);
  let right = Math.min(x + width, rect.right);
  let top = Math.max(y, rect.top);
  let bottom = Math.min(y + height, rect.bottom);
  if (!anchor.matches(":modal")) {
    for (let parent: Element | null = anchor.parentElement; parent;) {
      const style = win.getComputedStyle(parent);
      if (style.overflowX !== "visible" || style.overflowY !== "visible") {
        const bounds = parent.getBoundingClientRect();
        if (style.overflowX !== "visible") {
          left = Math.max(left, bounds.left + parent.clientLeft);
          right = Math.min(right, bounds.left + parent.clientLeft + parent.clientWidth);
        }
        if (style.overflowY !== "visible") {
          top = Math.max(top, bounds.top + parent.clientTop);
          bottom = Math.min(bottom, bounds.top + parent.clientTop + parent.clientHeight);
        }
      }
      if (parent.matches(":modal, :popover-open")) break;
      const root = parent.getRootNode();
      parent = parent.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
    }
  }
  const gutter = 8;
  const availableWidth = right > left ? right - left : width;
  dialog.style.maxWidth = `${Math.max(0, availableWidth - 2 * gutter)}px`;
  dialog.style.maxHeight = `${Math.max(0, height - 2 * gutter)}px`;
  const centerX = right > left ? (left + right) / 2 : x + width / 2;
  const centerY = bottom > top ? (top + bottom) / 2 : y + height / 2;
  const { offsetWidth, offsetHeight } = dialog;
  Object.assign(dialog.style, {
    left: `${Math.max(x + gutter, Math.min(centerX - offsetWidth / 2, x + width - offsetWidth - gutter))}px`,
    top: `${Math.max(y + gutter, Math.min(centerY - offsetHeight / 2, y + height - offsetHeight - gutter))}px`,
    transform: "none",
  });
}

export function imageFile(data: DataTransfer) {
  return [...data.files].find(file => file.type.startsWith("image/"));
}

function dropTarget(data: DataTransfer) {
  const file = imageFile(data);
  const fragment = document.createElement("template");
  fragment.innerHTML = data.getData("text/html");
  const image = fragment.content.querySelector("img");
  const anchor = fragment.content.querySelector("a");
  const src = image?.getAttribute("src")?.trim();
  // Browsers can supply a hosted image and a local copy of its pixels.
  if (file && !(src && /^https?:\/\//i.test(src) && destination(src, true))) return { file };
  const uri = data.getData("text/uri-list").split(/\r?\n/)
    .map(line => line.trim()).find(line => line && !line.startsWith("#"));
  const plain = data.getData("text/plain").trim();
  const candidate = src || uri || anchor?.getAttribute("href")?.trim() || plain;
  if (!candidate || !/^(?:https?:\/\/|mailto:)/i.test(candidate)) return;
  const isImage = !!src || /\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#]|$)/i.test(candidate);
  const url = destination(candidate, isImage);
  if (!url) return;
  const text = isImage ? image?.getAttribute("alt")?.trim() ?? ""
    : anchor?.textContent?.trim() || plain || candidate;
  return { isImage, markup: resourceMarkup(url, text, isImage) };
}

/** Share drop classification so a hosted image never becomes both a link and an image. */
export function bindDrop(ctx: TintPluginContext, upload?: (file: File) => Promise<boolean>) {
  const { editor, surface, signal } = ctx;
  let internal = false;
  surface.addEventListener("dragstart", () => { internal = editor.selectionStart !== editor.selectionEnd; }, { signal });
  surface.addEventListener("dragend", () => { internal = false; }, { signal });
  surface.addEventListener("dragover", event => {
    const data = event.dataTransfer;
    if (!data || internal || event.defaultPrevented || !ctx.canInsert()) return;
    const file = upload && [...data.items].some(item => item.kind === "file" && item.type.startsWith("image/"));
    const external = !data.types.includes("Files")
      && (data.types.includes("text/uri-list") || data.types.includes("text/html"));
    if (file || external) event.preventDefault();
  }, { signal });
  surface.addEventListener("drop", event => {
    if (!event.dataTransfer || internal || event.defaultPrevented || !ctx.canInsert()) return;
    const target = dropTarget(event.dataTransfer);
    if (!target || (target.file ? !upload : target.isImage !== !!upload)) return;
    event.preventDefault();
    setDropCaret(ctx, event);
    if (target.file) void upload!(target.file);
    else ctx.replace(target.markup);
  }, { signal });
}

function setDropCaret({ editor, surface, root }: TintPluginContext, event: DragEvent) {
  const doc = editor.ownerDocument as Document & {
    caretPositionFromPoint?: (x: number, y: number, options?: { shadowRoots?: ShadowRoot[] }) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const caret = doc.caretPositionFromPoint?.(event.clientX, event.clientY, { shadowRoots: [root] })
    ?? (() => {
      const range = doc.caretRangeFromPoint?.(event.clientX, event.clientY);
      return range ? { offsetNode: range.startContainer, offset: range.startOffset } : null;
    })();
  const point = caret?.offsetNode === surface ? Math.max(0, Math.min(editor.value.length, caret.offset)) : editor.selectionStart;
  editor.setSelectionRange(point, point);
}
