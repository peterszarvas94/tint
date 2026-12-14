import { defaults, type PluginHost } from "./plugins.js";
import { page } from "./settings.js";
import { ariaShortcut, formatShortcut } from "./shortcuts.js";
import type { TintEditor } from "./tint-editor.js";

const nativeFocusgroup = "focusGroup" in HTMLElement.prototype;

/** Delegate both the fixed and selection toolbars to the same keyboard model. */
export function bindToolbars(root: ShadowRoot, editor: TintEditor) {
  root.addEventListener("click", event => {
    const button = (event.target as Element).closest<HTMLButtonElement>(".toolbar button[data-command]");
    if (button && button.ariaDisabled !== "true") editor.exec(button.dataset.command!);
  });
  if (nativeFocusgroup) return;
  root.addEventListener("focusin", event => {
    const bar = (event.target as Element).closest(".toolbar");
    for (const button of bar?.querySelectorAll("button") ?? []) button.tabIndex = button === event.target ? 0 : -1;
  });
  root.addEventListener("keydown", event => {
    const { key, target } = event as KeyboardEvent;
    const bar = (target as Element).closest(".toolbar");
    if (!bar || !["Home", "End", "ArrowLeft", "ArrowRight"].includes(key)) return;
    const buttons = [...bar.querySelectorAll("button")];
    const index = buttons.indexOf(target as HTMLButtonElement);
    if (index < 0) return;
    const last = buttons.length - 1;
    const rtl = getComputedStyle(bar).direction === "rtl";
    const step = (key === "ArrowRight") !== rtl ? 1 : -1;
    const next = key === "Home" ? 0 : key === "End" ? last : (index + step + last + 1) % (last + 1);
    event.preventDefault();
    buttons[next].focus();
  });
}

export function renderToolbar(editor: TintEditor, host: PluginHost, bar: HTMLElement, layout: readonly string[]) {
  const doc = editor.ownerDocument;
  const focused = bar.querySelector<HTMLButtonElement>("button:focus")?.dataset.command;
  const bindings = host.shortcuts.list();
  const t = editor.t;
  bar.replaceChildren();
  bar.classList.add("toolbar");
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-controls", "source");
  bar.setAttribute("focusgroup", "toolbar wrap");
  bar.setAttribute("aria-label", t(bar.classList.contains("bubble") ? "selectionMenu" : "formatting"));
  let group: HTMLDivElement | undefined;
  let first = true;
  for (const name of layout) {
    if (name === "|") { group = undefined; continue; }
    const command = host.commands.get(name)?.command;
    if (!command) continue;
    if (!group) {
      group = doc.createElement("div");
      group.className = "group";
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", t("formattingGroup", { number: bar.children.length + 1 }));
      if (!first) {
        const separator = doc.createElement("span");
        separator.className = "separator";
        separator.setAttribute("role", "separator");
        separator.setAttribute("aria-orientation", "vertical");
        group.append(separator);
      }
      bar.append(group);
    }
    const button = doc.createElement("button");
    button.type = "button";
    button.dataset.command = name;
    if (command.dialog) button.setAttribute("aria-haspopup", "dialog");
    if (command.isActive) button.setAttribute("aria-pressed", String(editor.isActive(name)));
    if (!nativeFocusgroup) button.tabIndex = first ? 0 : -1;
    first = false;
    const label = t(name);
    const keys = bindings[name] ?? [];
    button.title = keys.length ? `${label} (${keys.map(formatShortcut).join(", ")})` : label;
    button.setAttribute("aria-label", label);
    if (keys.length) button.setAttribute("aria-keyshortcuts", keys.map(ariaShortcut).join(" "));
    const glyph = command.icon ?? name;
    const custom = host.local.icons.get(glyph) ?? page.icons.get(glyph) ?? host.icons.get(glyph);
    const markup = custom ?? (glyph.trimStart().startsWith("<") ? glyph :
      command.icon && Object.hasOwn(defaults.icons, glyph) ? defaults.icons[glyph] : undefined);
    if (markup) {
      // Icons are trusted application configuration. Labels and document text are never HTML.
      button.innerHTML = markup;
      for (const child of button.children) child.setAttribute("aria-hidden", "true");
      const heading = button.querySelector(".heading-icon");
      if (heading) heading.textContent = t("headingMark", { level: glyph[1] });
    } else button.textContent = command.text ?? label;
    group.append(button);
    if (focused === name) button.focus({ preventScroll: true });
  }
  bar.hidden = first;
}
