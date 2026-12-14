import { bindings } from "./shortcuts.js";
import type { TintButton, TintImageUpload, TintLabel, TintPlugin, TintSetup, TintShortcut, TintThemeName } from "./types.js";

export const themeNames = [
  "accent", "accentText", "surface", "toolbar", "border", "text", "radius", "spacing",
  "padding", "font", "fontUi", "minHeight", "maxHeight", "buttonPressedBg", "buttonPressedText",
  "buttonPressedBorder", "hoverBg", "iconSize", "highlightBg", "highlightActiveBg",
] as const satisfies readonly TintThemeName[];

function merge<T>(target: Map<string, T>, values?: Record<string, T | null | undefined>) {
  for (const [name, value] of Object.entries(values ?? {})) {
    if (value == null || value === "") target.delete(name);
    else target.set(name, value);
  }
}

function validateButtons(buttons?: TintSetup["buttons"]) {
  for (const [name, button] of Object.entries(buttons ?? {})) {
    if (button == null) continue;
    if (!/^[\w-]+$/.test(name) || typeof button.run !== "function" || !button.label) {
      throw new TypeError(`Invalid button: ${name}`);
    }
    if (button.shortcut != null) bindings(button.shortcut);
  }
}

export function validate(name: string, plugin: TintPlugin) {
  if (!name || !/^\w[\w-]*$/.test(name) || name === "none" || (plugin.name && plugin.name !== name)) {
    throw new TypeError(`Invalid plugin name: ${name}`);
  }
  for (const [key, command] of Object.entries(plugin.commands ?? {})) {
    if (!/^[\w-]+$/.test(key) || typeof command?.execute !== "function" || typeof command.label !== "string") {
      throw new TypeError(`Invalid command ${key} in plugin ${name}`);
    }
  }
  validateButtons(plugin.buttons);
  for (const keys of Object.values(plugin.shortcuts ?? {})) bindings(keys);
}

export class Settings {
  labels = new Map<string, TintLabel>();
  icons = new Map<string, string>();
  buttons = new Map<string, TintButton>();
  theme = new Map<string, string>();
  shortcuts = new Map<string, TintShortcut>();
  plugins = new Map<string, TintPlugin>();
  states = new Map<string, boolean>();
  upload?: TintImageUpload | null;

  apply(options: TintSetup) {
    if (!options || typeof options !== "object") throw new TypeError("setup() takes an options object");
    const plugins = Object.entries(options.plugins ?? {});
    for (const [name, value] of plugins) {
      if (value != null && typeof value !== "boolean") validate(name, value);
    }
    validateButtons(options.buttons);
    for (const keys of Object.values(options.shortcuts ?? {})) if (keys != null) bindings(keys);
    for (const [name, value] of plugins) {
      if (value == null) {
        this.plugins.delete(name);
        this.states.delete(name);
      } else if (typeof value === "boolean") {
        this.states.set(name, value);
      } else {
        this.plugins.set(name, value);
        this.states.set(name, true);
      }
    }
    merge(this.labels, options.labels);
    merge(this.icons, options.icons);
    merge(this.shortcuts, options.shortcuts);
    merge(this.buttons, options.buttons);
    merge(this.theme, options.theme);
    if (options.onImageUpload !== undefined) this.upload = options.onImageUpload;
  }
}

export const page = new Settings();

/** Restore any pre-existing inline value when the last JS override is removed. */
export class Theme {
  #original = new Map<string, [string, string]>();
  apply(style: CSSStyleDeclaration, local: Settings) {
    for (const name of themeNames) {
      const property = "--te-" + name.replace(/[A-Z]/g, m => "-" + m.toLowerCase());
      const value = local.theme.get(name) ?? page.theme.get(name);
      const original = this.#original.get(name);
      if (value !== undefined) {
        if (!original) this.#original.set(name, [style.getPropertyValue(property), style.getPropertyPriority(property)]);
        style.setProperty(property, value);
      } else if (original) {
        style.setProperty(property, ...original);
        this.#original.delete(name);
      }
    }
  }
}
