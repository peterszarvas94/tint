import type { TintPlugin, TintPluginMap } from "../types.js";
import { selectionRect } from "./text-layout.js";

export const bubbleMenuPlugin: TintPlugin<TintPluginMap["bubbleMenu"]> & { name: string } = {
  name: "bubbleMenu",
  labels: { selectionMenu: "Selection formatting" },
  setup(ctx) {
    const { editor, root, surface, frame, signal } = ctx;
    const view = editor.ownerDocument.defaultView!;
    const bar = editor.ownerDocument.createElement("div");
    bar.className = "bubble";
    bar.part.add("bubble-menu");
    bar.hidden = true;
    const native = "popover" in HTMLElement.prototype;
    if (native) bar.setAttribute("popover", "manual");
    frame.append(bar);
    let pending = 0;
    let dismissed = false;
    let selecting = false;
    const isOpen = () => !bar.hidden && (!native || bar.matches(":popover-open"));
    function hide() {
      if (native && isOpen()) bar.hidePopover();
      bar.hidden = true;
    }
    function position() {
      pending = 0;
      if (signal.aborted || selecting || dismissed || !ctx.canInsert() || !bar.childElementCount
        || surface.selectionStart === surface.selectionEnd || frame.querySelector(".find[open]")
        || (root.activeElement !== surface && !bar.matches(":focus-within"))) return hide();
      const rect = selectionRect(surface);
      const viewport = view.visualViewport;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const right = left + (viewport?.width ?? view.innerWidth);
      const bottom = top + (viewport?.height ?? view.innerHeight);
      if (!rect || rect.bottom < top || rect.top > bottom) return hide();
      bar.hidden = false;
      if (native && !isOpen()) bar.showPopover();
      const x = (rect.left + rect.right - bar.offsetWidth) / 2;
      const above = rect.top - bar.offsetHeight - 8;
      const below = rect.bottom + 8;
      const y = above < Math.max(top + 4, surface.getBoundingClientRect().top)
        && below + bar.offsetHeight < bottom ? below : above;
      bar.style.left = `${Math.max(left + 4, Math.min(x, right - bar.offsetWidth - 4))}px`;
      bar.style.top = `${Math.max(top + 4, Math.min(y, bottom - bar.offsetHeight - 4))}px`;
    }
    function schedule() {
      if (!pending && !signal.aborted) pending = view.requestAnimationFrame(position);
    }
    function refresh() {
      hide();
      ctx.renderToolbar(bar, editor.bubbleMenu);
      bar.hidden = true;
      schedule();
    }
    function dismiss() {
      dismissed = true;
      hide();
    }
    bar.addEventListener("mousedown", event => event.preventDefault());
    bar.addEventListener("click", () => view.requestAnimationFrame(dismiss));
    surface.addEventListener("pointerdown", () => { selecting = true; hide(); }, { signal });
    for (const type of ["pointerup", "pointercancel"]) view.addEventListener(type, () => {
      if (selecting) { selecting = dismissed = false; schedule(); }
    }, { signal });
    editor.addEventListener("editorupdate", () => { dismissed = false; schedule(); }, { signal });
    root.addEventListener("focusin", schedule, { signal });
    root.addEventListener("focusout", schedule, { signal });
    root.addEventListener("keydown", event => {
      if ((event as KeyboardEvent).key !== "Escape" || !isOpen()) return;
      event.preventDefault();
      dismiss();
      surface.focus({ preventScroll: true });
    }, { signal });
    view.addEventListener("scroll", schedule, { signal, capture: true });
    surface.addEventListener("scroll", schedule, { signal });
    view.addEventListener("resize", schedule, { signal });
    view.visualViewport?.addEventListener("resize", schedule, { signal });
    view.visualViewport?.addEventListener("scroll", schedule, { signal });
    return {
      api: { hide: dismiss, isOpen }, refresh, editableChanged: schedule, reset: hide,
      destroy() { view.cancelAnimationFrame(pending); hide(); bar.remove(); },
    };
  },
};

export const statusBarPlugin: TintPlugin & { name: string } = {
  name: "statusBar", defaultEnabled: true,
  labels: { word: "{count} word", words: "{count} words", oneImage: "{count} image", images: "{count} images" },
  setup({ frame, editor, t, signal }) {
    const bar = editor.ownerDocument.createElement("div");
    bar.className = "status-bar";
    bar.part.add("status-bar");
    const metrics = editor.ownerDocument.createElement("span");
    metrics.setAttribute("role", "status");
    const words = editor.ownerDocument.createElement("span");
    bar.append(metrics, words);
    frame.append(bar);
    let count = 0, images = 0;
    function refresh() {
      const parts = [t(count === 1 ? "word" : "words", { count })];
      if (images) parts.push(t(images === 1 ? "oneImage" : "images", { count: images }));
      words.textContent = parts.join(" · ");
    }
    editor.addEventListener("editorupdate", event => {
      if (count === event.detail.words && images === event.detail.images) return;
      count = event.detail.words;
      images = event.detail.images;
      refresh();
    }, { signal });
    return {
      refresh,
      metricsChanged(values) {
        const text = values.join(" · ");
        if (metrics.textContent !== text) metrics.textContent = text;
      },
      destroy() { bar.remove(); },
    };
  },
};
