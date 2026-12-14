import type { EditorSnapshot } from "./types.js";

type HistoryGroup = string | { active: boolean };
type HistoryEntry = {
  before: EditorSnapshot;
  after: EditorSnapshot;
  group: HistoryGroup | undefined;
  time: number;
};

const limit = 100;
const typingPause = 750;

export class EditHistory {
  #past: HistoryEntry[] = [];
  #future: HistoryEntry[] = [];

  get canUndo() { return this.#past.length > 0; }
  get canRedo() { return this.#future.length > 0; }

  clear() {
    this.#past.length = 0;
    this.#future.length = 0;
  }

  record(before: EditorSnapshot, after: EditorSnapshot, group?: HistoryGroup, time = 0) {
    if (before.value === after.value) return;

    const last = this.#past.at(-1);
    // A composition has its own identity. Ordinary typing and deletion group
    // only while the caret stays continuous and the user hasn't paused.
    const merge = group && last?.group === group && (typeof group === "object"
      || (time - last.time <= typingPause
        && before.selectionStart === last.after.selectionStart
        && before.selectionEnd === last.after.selectionEnd));
    if (merge) {
      if (last.before.value === after.value) this.#past.pop();
      else Object.assign(last, { after, time });
    } else {
      this.#past.push({ before, after, group, time });
      if (this.#past.length > limit) this.#past.shift();
    }
    this.#future.length = 0;
  }

  undo() {
    const entry = this.#past.pop();
    if (!entry) return;
    entry.group = undefined;
    this.#future.push(entry);
    return entry.before;
  }

  redo() {
    const entry = this.#future.pop();
    if (!entry) return;
    this.#past.push(entry);
    return entry.after;
  }
}
