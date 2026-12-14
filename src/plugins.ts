import { editingPlugins } from "./plugins/editing.js";
import { imagePlugin } from "./plugins/image.js";
import { linkPlugin } from "./plugins/link.js";
import { mobileFullscreenPlugin } from "./plugins/mobile-fullscreen.js";
import { bubbleMenuPlugin, statusBarPlugin } from "./plugins/chrome.js";
import { findPlugin } from "./plugins/find.js";
import { icon } from "./appearance.js";
import { page, Settings, themeNames, validate } from "./settings.js";
import { bindings, formatShortcut, Shortcuts } from "./shortcuts.js";
import type {
  TintButton, TintLabel, TintPlugin, TintPluginCommand, TintPluginContext, TintPluginInstance, TintSetup, TintShortcut,
} from "./types.js";

type NamedPlugin = TintPlugin & { name: string };
const builtins = new Map<string, TintPlugin>(
  [...editingPlugins, imagePlugin, linkPlugin, findPlugin, bubbleMenuPlugin, statusBarPlugin, mobileFullscreenPlugin].map(plugin => [plugin.name, plugin]),
);
const builtinLabels: Record<string, string> = {
  formatting: "Formatting", formattingGroup: "Formatting group {number}", markdown: "Markdown",
  insert: "Insert", cancel: "Cancel", save: "Save", valueMissing: "Please fill out this field.",
};
const icons: Record<string, string> = {};
const shortcuts: Record<string, readonly string[]> = {};
for (const plugin of builtins.values()) {
  for (const [name, command] of Object.entries(plugin.commands ?? {})) {
    builtinLabels[name] = command.label;
    if (command.icon) icons[name] = icon(command.icon);
  }
  for (const [name, keys] of Object.entries(plugin.shortcuts ?? {})) shortcuts[name] = Object.freeze(bindings(keys));
  for (const [name, label] of Object.entries(plugin.labels ?? {})) {
    if (typeof label === "string") builtinLabels[name] = label;
  }
}
/** Original settings, before page and editor overrides. */
export const defaults = Object.freeze({
  labels: Object.freeze(builtinLabels), icons: Object.freeze(icons), shortcuts: Object.freeze(shortcuts),
  plugins: Object.freeze(Object.fromEntries([...builtins].map(([name, p]) => [name, !!p.defaultEnabled]))),
  toolbar: "bold italic | h1 h2 h3 | bulletList taskList orderedList blockquote | code codeBlock | link image | undo redo",
  bubbleMenu: "bold italic strike code | link",
});
/** Built-in keys for discovering configuration options. */
export const names = Object.freeze({
  labels: Object.freeze(Object.keys(builtinLabels)), icons: Object.freeze(Object.keys(icons)),
  commands: Object.freeze([...builtins.values()].flatMap(p => Object.keys(p.commands ?? {}))),
  shortcuts: Object.freeze(Object.keys(shortcuts)), plugins: Object.freeze([...builtins.keys()]),
  theme: Object.freeze(themeNames),
});

const registered = new Map<string, TintPlugin>();
const listeners = new Set<() => void>();

/** Register or replace a named plugin on the page. */
export function definePlugin(plugin: NamedPlugin) {
  validate(plugin.name, plugin);
  registered.set(plugin.name, plugin);
  for (const refresh of listeners) refresh();
}

/** Remove a registration and restore any built-in with the same name. */
export function undefinePlugin(name: string) {
  if (registered.delete(name)) for (const refresh of listeners) refresh();
}

/** List the available page plugins, including disabled ones. */
export function getDefinedPlugins() {
  return [...new Set([...builtins.keys(), ...registered.keys(), ...page.plugins.keys()])];
}

/** Page defaults; an editor's setup and HTML attributes take precedence. */
export function setup(options: TintSetup = {}) {
  page.apply(options);
  for (const refresh of listeners) refresh();
}

export const tint = { definePlugin, undefinePlugin, getDefinedPlugins, setup, defaults, names, formatShortcut };

interface Mounted {
  plugin: TintPlugin;
  controller: AbortController;
  ctx: TintPluginContext;
  instance: TintPluginInstance;
}

export class PluginHost {
  readonly active = new Map<string, Mounted>();
  readonly commands = new Map<string, { command: TintPluginCommand | TintButton; run(arg?: string | URL): boolean | void }>();
  readonly shortcuts = new Shortcuts();
  readonly labels = new Map<string, TintLabel>();
  readonly icons = new Map<string, string>();
  readonly local = new Settings();
  #metrics = new Map<string, string>();
  #refresh?: () => void;
  #syncing = false;

  #syncMetrics() {
    const values = [...this.#metrics.values()];
    for (const { instance } of this.active.values()) instance.metricsChanged?.(values);
  }

  enabled(attribute: string | null, mobile: boolean, bubble: boolean) {
    const catalog = new Map([...builtins, ...registered, ...page.plugins, ...this.local.plugins]);
    const tokens = attribute?.split(/[\s,]+/).filter(Boolean) ?? [];
    const explicit = new Map(tokens.map(token => [token.replace(/^-/, ""), !token.startsWith("-")]));
    for (const [name, plugin] of catalog) {
      const enabled = explicit.get(name) ?? (!explicit.get("none") && (
        this.local.states.get(name) ?? page.states.get(name) ?? plugin.defaultEnabled
        ?? ((name === "mobileFullscreen" && mobile) || (name === "bubbleMenu" && bubble))
      ));
      if (!enabled) catalog.delete(name);
    }
    return catalog;
  }

  connect(refresh: () => void) {
    this.#refresh = refresh;
    listeners.add(refresh);
  }

  disconnect() {
    if (this.#refresh) listeners.delete(this.#refresh);
    this.#refresh = undefined;
    this.#clearCommands();
    for (const [name, mounted] of this.active) this.#unmount(name, mounted);
  }

  #clearCommands() {
    this.labels.clear();
    this.commands.clear();
    this.icons.clear();
    this.shortcuts.resolve([], () => false);
  }

  #unmount(name: string, mounted: Mounted) {
    this.active.delete(name);
    mounted.controller.abort();
    for (const key of this.#metrics.keys()) if (key.startsWith(name + ":")) this.#metrics.delete(key);
    try { mounted.instance.destroy?.(); }
    catch (error) { console.error(`Failed to remove Tint plugin ${name}`, error); }
  }

  sync(base: Omit<TintPluginContext, "signal" | "setMetric">) {
    if (!this.#refresh) return;
    if (this.#syncing) {
      queueMicrotask(this.#refresh);
      return;
    }
    this.#syncing = true;
    try {
      const enabled = this.enabled(base.editor.plugins, base.editor.mobileFullscreen, base.editor.hasAttribute("bubble-menu"));
      this.#clearCommands();
      const buttons = new Map<string, TintButton>();
      const buttonKeys = new Map<string, TintShortcut>();
      const pluginKeys = new Map<string, TintShortcut>();
      for (const [name, mounted] of this.active) {
        if (enabled.get(name) !== mounted.plugin) this.#unmount(name, mounted);
      }
      for (const [name, plugin] of enabled) {
        if (!this.#refresh) break;
        const previous = new Map<string, TintLabel | undefined>();
        for (const [key, label] of Object.entries(plugin.labels ?? {})) {
          previous.set(key, this.labels.get(key));
          if (label != null && label !== "") this.labels.set(key, label);
        }
        if (!this.active.has(name)) {
          const controller = new AbortController();
          const { signal } = controller;
          const ctx: TintPluginContext = {
            ...base, signal,
            setMetric: (key, text) => {
              if (signal.aborted) return;
              if (text) this.#metrics.set(`${name}:${key}`, text);
              else this.#metrics.delete(`${name}:${key}`);
              this.#syncMetrics();
            },
            isEditable: () => !signal.aborted && base.isEditable(),
            canInsert: () => !signal.aborted && base.canInsert(),
            replace: (...args) => !signal.aborted && base.replace(...args),
            restoreHistory: action => !signal.aborted && base.restoreHistory(action),
          };
          try {
            const result = plugin.setup?.(ctx);
            const instance = typeof result === "function" ? { destroy: result } : result ?? {};
            const mounted = { plugin, controller, ctx, instance };
            if (!this.#refresh) {
              this.#unmount(name, mounted);
              break;
            }
            this.active.set(name, mounted);
          } catch (error) {
            controller.abort();
            for (const [key, label] of previous) {
              if (label === undefined) this.labels.delete(key);
              else this.labels.set(key, label);
            }
            console.error(`Failed to mount Tint plugin ${name}`, error);
            continue;
          }
        }
        const { ctx } = this.active.get(name)!;
        for (const [key, command] of Object.entries(plugin.commands ?? {})) {
          this.commands.set(key, { command, run: arg => command.execute(base.editor, arg, ctx) });
        }
        for (const [key, value] of Object.entries(plugin.shortcuts ?? {})) pluginKeys.set(key, value);
        for (const [key, value] of Object.entries(plugin.icons ?? {})) this.icons.set(key, value);
        for (const [key, value] of Object.entries(plugin.buttons ?? {})) buttons.set(key, value);
      }
      if (!this.#refresh) return;
      for (const [key, button] of new Map([...buttons, ...page.buttons, ...this.local.buttons])) {
        this.commands.set(key, { command: button, run: arg => button.run(base.editor, arg) });
        if (button.shortcut != null) buttonKeys.set(key, button.shortcut);
      }
      this.shortcuts.resolve(base.editor.shortcuts === "none" ? [] :
        [this.local.shortcuts, page.shortcuts, buttonKeys, pluginKeys], key => this.commands.has(key));
      this.#syncMetrics();
      return true;
    } finally {
      this.#syncing = false;
    }
  }

  notify(event: "reset" | "refresh" | "contentChanged" | "editableChanged") {
    for (const { instance } of this.active.values()) instance[event]?.();
  }
}
