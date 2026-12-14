import type { TintShortcut } from "./types.js";

const apple = /Mac|iPhone|iPad|iPod/.test(navigator.platform);
const modifiers = ["Control", "Alt", "Shift", "Meta"];
const aliases = new Map([
  ["ctrl", "Control"], ["control", "Control"], ["alt", "Alt"], ["option", "Alt"],
  ["shift", "Shift"], ["meta", "Meta"], ["cmd", "Meta"], ["command", "Meta"],
  ["mod", apple ? "Meta" : "Control"],
]);

/** Resolve Mod and modifier aliases into the order used for keyboard events. */
export function ariaShortcut(shortcut: string) {
  const parts = shortcut.trim().split(/\+(?!$)/);
  const key = parts.pop()!.trim();
  const mods = parts.map(value => aliases.get(value.trim().toLowerCase()));
  if (!key || mods.includes(undefined)) throw new TypeError(`Invalid shortcut: ${shortcut}`);
  return [...modifiers.filter(m => mods.includes(m)), key.length === 1 ? key.toUpperCase() : key].join("+");
}

/** Format a binding for the current platform, e.g. Ctrl+B or ⌘B. */
export function formatShortcut(shortcut: string): string {
  const binding = ariaShortcut(shortcut);
  if (!apple) return binding.replace(/^Control\+/, "Ctrl+");
  return binding.replace("Control+", "⌃").replace("Alt+", "⌥").replace("Shift+", "⇧").replace("Meta+", "⌘");
}

export function bindings(value: TintShortcut) {
  const list = typeof value === "string" ? [value] : [...value];
  list.forEach(ariaShortcut);
  return list;
}

export class Shortcuts {
  #commands = new Map<string, { name: string; key: string }>();

  resolve(layers: Map<string, TintShortcut>[], available: (name: string) => boolean) {
    this.#commands.clear();
    const assigned = new Set<string>();
    // Higher layers replace all bindings for the command and win key conflicts.
    for (const layer of layers) {
      for (const [name, keys] of layer) {
        if (assigned.has(name) || !available(name)) continue;
        assigned.add(name);
        for (const key of bindings(keys)) {
          const id = ariaShortcut(key).toLowerCase();
          if (!this.#commands.has(id)) this.#commands.set(id, { name, key });
        }
      }
    }
  }

  list(): Record<string, string[]> {
    const result: Record<string, string[]> = Object.create(null);
    for (const { name, key } of this.#commands.values()) (result[name] ??= []).push(key);
    return result;
  }

  lookup(event: KeyboardEvent) {
    if (event.getModifierState("AltGraph")) return;
    const mods = modifiers.filter(m => event.getModifierState(m));
    const find = (key: string) => this.#commands.get([...mods, key].join("+").toLowerCase())?.name;
    // Shift+8 may produce * instead of 8.
    return find(event.key === " " ? "Space" : event.key)
      ?? (/^Digit\d$/.test(event.code) ? find(event.code.slice(-1)) : undefined);
  }
}
