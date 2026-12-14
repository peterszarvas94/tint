import type { TintFindApi, TintPlugin } from "../types.js";
import { textLayout } from "./text-layout.js";

const template = document.createElement("template");
template.innerHTML = `
  <dialog class="find" part="find">
    <search>
      <label><span data-label="search"></span><input name="query" autofocus autocomplete="off"></label>
      <output></output>
      <button type="button" data-action="matchCase" aria-pressed="false">Aa</button>
      <button type="button" data-action="previous">↑</button>
      <button type="button" data-action="next">↓</button>
      <button type="button" data-action="close">×</button>
    </search>
    <div>
      <label><span data-label="replaceWith"></span><input name="replacement" autocomplete="off"></label>
      <button type="button" data-action="replace"></button>
      <button type="button" data-action="replaceAll"></button>
    </div>
  </dialog>`;

export const findPlugin: TintPlugin<TintFindApi> & { name: string } = {
  name: "find", defaultEnabled: true,
  commands: {
    find: {
      label: "Find and replace", icon: "find", dialog: true, allowReadOnly: true,
      execute(editor, arg) { editor.getPlugin("find")?.open(arg?.toString()); },
    },
  },
  shortcuts: { find: "Mod+F" },
  labels: {
    search: "Find", replaceWith: "Replace with", replace: "Replace", replaceAll: "Replace all",
    previous: "Previous match", next: "Next match", close: "Close", matchCase: "Match case",
    matches: "{current} of {count}", noMatches: "No matches",
  },
  setup(ctx) {
    const { editor, surface, signal, t } = ctx;
    const bar = template.content.firstElementChild!.cloneNode(true) as HTMLDialogElement;
    const query = bar.querySelector<HTMLInputElement>("[name=query]")!;
    const replacement = bar.querySelector<HTMLInputElement>("[name=replacement]")!;
    const status = bar.querySelector("output")!;
    const buttons = new Map([...bar.querySelectorAll("button")].map(b => [b.dataset.action!, b]));
    let matches: { start: number; end: number }[] = [];
    const marks = new Map<number, HTMLElement>();
    let current = -1;
    let layout: ReturnType<typeof textLayout> | undefined;
    let sensitive = false;
    let replacing = false;
    const observer = new ResizeObserver(() => layout?.sync());

    function update() {
      const count = matches.length;
      status.textContent = count ? t("matches", { current: current + 1, count }) : query.value ? t("noMatches") : "";
      for (const name of ["next", "previous", "replace", "replaceAll"]) {
        buttons.get(name)!.disabled = !count || (name.startsWith("replace") && !ctx.canInsert());
      }
      replacement.disabled = !ctx.isEditable();
    }
    // A one-letter search in a draft with inline images can find hundreds
    // of thousands of hits. Bound the mirror DOM while keeping every offset.
    function paint() {
      if (!layout) return;
      const source = editor.value;
      const fragment = editor.ownerDocument.createDocumentFragment();
      const first = Math.max(0, current - 500);
      let last = 0;
      marks.clear();
      for (let i = first; i < Math.min(matches.length, first + 1000); i++) {
        const { start, end } = matches[i];
        const mark = editor.ownerDocument.createElement("mark");
        mark.textContent = source.slice(start, end);
        fragment.append(source.slice(last, start), mark);
        last = end;
        marks.set(i, mark);
      }
      if (marks.size) fragment.append(source.slice(last) + "\u200b");
      layout.layer.replaceChildren(fragment);
      layout.sync();
    }
    function select(index: number, reveal = true) {
      marks.get(current)?.removeAttribute("data-current");
      current = matches.length ? (index + matches.length) % matches.length : -1;
      const match = matches[current];
      if (match) {
        if (!marks.has(current)) paint();
        const mark = marks.get(current)!;
        mark.setAttribute("data-current", "");
        if (reveal) {
          editor.setSelectionRange(match.start, match.end);
          const y = mark.offsetTop;
          if (y < surface.scrollTop || y + mark.offsetHeight > surface.scrollTop + surface.clientHeight) {
            surface.scrollTop = y - surface.clientHeight / 2;
          }
          layout?.scroll();
        }
      }
      update();
      return !!match;
    }
    function search(from = 0, reveal = true) {
      if (!bar.open || !layout) return;
      marks.clear();
      layout.layer.replaceChildren();
      matches = [];
      current = -1;
      if (query.value) {
        const pattern = new RegExp(query.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), sensitive ? "gu" : "giu");
        for (const match of editor.value.matchAll(pattern)) {
          matches.push({ start: match.index, end: match.index + match[0].length });
        }
      }
      select(Math.max(0, matches.findIndex(match => match.start >= from)), reveal);
    }
    function open(text?: string) {
      if (signal.aborted || surface.disabled) return;
      if (ctx.frame.hidden) editor.focus();
      if (ctx.frame.hidden) return;
      if (!bar.open) {
        surface.before(bar);
        layout = textLayout(surface);
        observer.observe(surface);
        observer.observe(bar);
        observer.observe(ctx.toolbar);
        bar.show();
      }
      query.value = text ?? (editor.getSelectedText().split("\n")[0] || query.value);
      query.focus();
      query.select();
      search(editor.selectionStart);
    }
    function close() {
      if (!bar.open && !layout) return;
      bar.close();
      bar.remove();
      observer.disconnect();
      layout?.layer.remove();
      layout = undefined;
      matches = [];
      marks.clear();
      current = -1;
    }
    function replace(text = replacement.value, all = false) {
      const selected = matches[current];
      if (!selected || !ctx.canInsert()) return 0;
      const targets = all ? matches : [selected];
      const start = targets[0].start;
      const end = targets[targets.length - 1].end;
      const source = editor.value;
      const result = targets.map((item, i) => (i ? source.slice(targets[i - 1].end, item.start) : "") + text).join("");
      replacing = true;
      try {
        const changed = ctx.replace(result, { start, end }, false);
        search(start + result.length);
        return changed ? targets.length : 0;
      } finally { replacing = false; }
    }
    const api: TintFindApi = {
      open, close, toggle: () => bar.open ? close() : open(),
      next: () => select(current + 1), previous: () => select(current - 1),
      replace: text => !!replace(text), replaceAll: text => replace(text, true),
    };
    function refresh() {
      bar.setAttribute("aria-label", t("find"));
      for (const el of bar.querySelectorAll<HTMLElement>("[data-label]")) {
        const label = t(el.dataset.label!);
        el.textContent = label;
        const input = el.parentElement!.querySelector("input")!;
        input.placeholder = label;
        input.setAttribute("aria-label", label);
      }
      for (const [name, button] of buttons) {
        button.title = t(name);
        button.setAttribute("aria-label", t(name));
        if (name.startsWith("replace")) button.textContent = t(name);
      }
      update();
      layout?.sync();
    }
    bar.addEventListener("input", event => {
      event.stopPropagation();
      if (event.target === query) search();
    });
    bar.addEventListener("change", event => event.stopPropagation());
    buttons.get("matchCase")!.addEventListener("click", () => {
      sensitive = !sensitive;
      buttons.get("matchCase")!.ariaPressed = String(sensitive);
      search();
    });
    for (const name of ["next", "previous", "close", "replace", "replaceAll"] as const) {
      buttons.get(name)!.addEventListener("click", () => api[name]());
    }
    bar.addEventListener("keydown", event => {
      if (event.key !== "Enter" || event.isComposing || !(event.target instanceof HTMLInputElement)) return;
      event.preventDefault();
      if (event.target === replacement) api.replace();
      else if (event.shiftKey) api.previous();
      else api.next();
    });
    ctx.root.addEventListener("keydown", event => {
      if (!bar.open || (event as KeyboardEvent).key !== "Escape"
        || (event.target !== surface && !bar.contains(event.target as Node))) return;
      event.preventDefault();
      close();
      surface.focus();
    }, { signal });
    bar.addEventListener("close", () => { if (!bar.open) close(); });
    surface.addEventListener("scroll", () => layout?.scroll(), { signal });
    return {
      api, refresh, reset: close, destroy: close,
      editableChanged() { if (surface.disabled) close(); else update(); },
      contentChanged() { if (!replacing) search(editor.selectionStart, false); },
    };
  },
};
