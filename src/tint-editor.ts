import { styles } from "./appearance.js";
import { metrics } from "./commands.js";
import { EditHistory } from "./history.js";
import { defaults, PluginHost } from "./plugins.js";
import { page, Theme } from "./settings.js";
import { bindToolbars, renderToolbar } from "./toolbar.js";
import type {
  EditorSnapshot, HeadingLevel, ReplacementRange, SelectionDirection, TintCommand, TintCommandAlias, TintToolbarItem,
  TintImageUpload, TintLabels, TintPluginMap, TintSetup, TintLabelName, TintEditorDetail,
} from "./types.js";

export type * from "./types.js";
export { tint as default, tint, definePlugin, undefinePlugin, getDefinedPlugins, setup, defaults, names } from "./plugins.js";
export { formatShortcut } from "./shortcuts.js";

type HistoryCommand = "undo" | "redo";

const defaultLabels: Readonly<TintLabels> = defaults.labels;
const aliases = new Map<string, TintCommand>([
  ["quote", "blockquote"],
  ["makeLink", "link"],
]);
const historyCommands = new Map<string, HistoryCommand>([["historyUndo", "undo"], ["historyRedo", "redo"]]);
const groupedInputs = new Set(["insertText", "deleteContentBackward", "deleteContentForward"]);

const template = document.createElement("template");
template.innerHTML = `
  <style>${styles}</style>
  <div class="frame" part="frame">
    <div class="toolbar" part="toolbar"></div>
    <textarea id="source" part="textarea" rows="9"></textarea>
  </div>
`;

export class TintEditor extends HTMLElement {
  /** Built-in translation keys and English fallback text. */
  static get defaultLabels() { return defaultLabels; }
  static formAssociated = true;
  static observedAttributes = ["value", "required", "readonly", "disabled", "placeholder",
    "rows", "toolbar", "plugins", "shortcuts", "bubble-menu", "mobile-fullscreen", "aria-label", "aria-labelledby", "aria-describedby"];

  #internals = this.attachInternals();
  #root = this.attachShadow({ mode: "open", delegatesFocus: true });
  #textarea: HTMLTextAreaElement;
  #frame: HTMLDivElement;
  #toolbar: HTMLDivElement;
  #internalFocus = false;
  #dirty = false;
  #formDisabled = false;
  #history = new EditHistory();
  #observed: EditorSnapshot;
  #pendingInput?: EditorSnapshot;
  #composition?: { active: boolean };
  #committed = "";
  #theme = new Theme();
  #customError = "";
  #updatePending = false;
  #lastUpdate?: EditorSnapshot;
  #metrics = { words: 0, images: 0 };
  #plugins = new PluginHost();
  #translate = (name: TintLabelName | (string & Record<never, never>), vars: Record<string, string | number> = {}) => this.#lookupLabel(name, vars);
  /** Alias for onImageUpload, retained for existing integrations. */
  get imageUpload(): TintImageUpload | undefined { return this.onImageUpload ?? undefined; }
  set imageUpload(handler: TintImageUpload | undefined) { this.#plugins.local.upload = handler; }

  constructor() {
    super();
    this.#root.append(template.content.cloneNode(true));
    this.#internals.role = "group";
    this.#textarea = this.#root.querySelector("textarea")!;
    this.#frame = this.#root.querySelector<HTMLDivElement>(".frame")!;
    this.#toolbar = this.#root.querySelector<HTMLDivElement>(".toolbar")!;
    this.#observed = this.#snapshot();

    this.#textarea.addEventListener("beforeinput", (event) => this.#beforeInput(event));
    this.#textarea.addEventListener("input", (event) => this.#onInput(event as InputEvent));
    this.#textarea.addEventListener("compositionstart", () => {
      this.#composition = { active: true };
    });
    this.#textarea.addEventListener("compositionend", () => {
      if (this.#composition) this.#composition.active = false;
    });
    this.#textarea.addEventListener("select", () => this.#selectionChanged());
    this.#textarea.addEventListener("selectionchange", () => this.#selectionChanged());
    this.#textarea.addEventListener("keydown", (event) => this.#shortcut(event));
    this.#root.addEventListener("focusout", (event) => {
      const { relatedTarget } = event as FocusEvent;
      if (this.#internalFocus || (!relatedTarget && this.#frame.closest(":modal"))) return;
      if (relatedTarget instanceof Node && this.#root.contains(relatedTarget)) return;
      this.#commitChange();
    });
    this.addEventListener("click", (event) => {
      if (event.composedPath()[0] === this) this.focus();
    });

    bindToolbars(this.#root, this);
  }

  connectedCallback() {
    // Preserve properties assigned by an embedder before the module loaded.
    for (const name of ["name", "defaultValue", "value", "toolbar", "disabled", "readOnly", "required", "placeholder", "rows", "mobileFullscreen", "plugins", "shortcuts", "theme", "bubbleMenu", "options", "imageUpload", "onImageUpload"]) {
      if (!Object.hasOwn(this, name)) continue;
      const value: unknown = Reflect.get(this, name);
      Reflect.deleteProperty(this, name);
      Reflect.set(this, name, value);
    }
    this.#plugins.connect(this.#syncPlugins);
    this.#syncPlugins();
  }

  disconnectedCallback() {
    this.#plugins.disconnect();
    this.#lastUpdate = undefined;
  }

  attributeChangedCallback(name: string, previous: string | null, next: string | null) {
    if (previous === next) return;
    switch (name) {
      case "value":
        if (!this.#dirty) this.#load(this.defaultValue);
        break;
      case "toolbar":
      case "bubble-menu":
      case "shortcuts":
      case "plugins":
      case "mobile-fullscreen":
        this.#syncPlugins();
        break;
      case "aria-label":
      case "aria-labelledby":
      case "aria-describedby":
        if (this.isConnected) this.#syncLabel();
        break;
      case "rows":
      case "placeholder":
        if (next === null && name === "rows") this.#textarea.rows = 9;
        else if (next === null) this.#textarea.removeAttribute(name);
        else this.#textarea.setAttribute(name, next);
        if (name === "placeholder") this.#plugins.notify("refresh");
        break;
      default:
        this.#syncEditable();
    }
  }

  /** Current Markdown. Assigning a new value clears undo history. */
  get value(): string { return this.#textarea.value; }
  set value(value: string | null | undefined) {
    this.#dirty = true;
    this.#load(value);
  }
  /** Initial Markdown and form reset value. */
  get defaultValue(): string { return this.getAttribute("value") ?? ""; }
  set defaultValue(value: string | null | undefined) { this.setAttribute("value", value ?? ""); }
  /** Field name used in FormData. */
  get name() { return this.getAttribute("name") ?? ""; }
  set name(value) { this.setAttribute("name", value); }
  /** Prevent interaction and omit this field from submission. */
  get disabled() { return this.hasAttribute("disabled"); }
  set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }
  /** Allow selection and search but prevent edits. */
  get readOnly() { return this.hasAttribute("readonly"); }
  set readOnly(value) { this.toggleAttribute("readonly", Boolean(value)); }
  /** Require a nonempty value for submission. */
  get required() { return this.hasAttribute("required"); }
  set required(value) { this.toggleAttribute("required", Boolean(value)); }
  /** Hint shown in the empty textarea. */
  get placeholder() { return this.#textarea.placeholder; }
  set placeholder(value) { this.setAttribute("placeholder", value); }
  /** Visible textarea rows before resizing. */
  get rows() { return this.#textarea.rows; }
  set rows(value: number) { this.setAttribute("rows", String(value)); }
  /** Opt into full-screen editing on narrow touchscreens. */
  get mobileFullscreen() { return this.hasAttribute("mobile-fullscreen"); }
  set mobileFullscreen(value: boolean) { this.toggleAttribute("mobile-fullscreen", value); }
  /** Return the URL to insert for a local image, or set null to inline files. */
  get onImageUpload(): TintImageUpload | null {
    const handler = this.#plugins.local.upload;
    return handler === undefined ? page.upload ?? null : handler;
  }
  set onImageUpload(handler: TintImageUpload | null | undefined) { this.#plugins.local.upload = handler; }

  /** Associated form, if any. */
  get form() { return this.#internals.form; }
  /** Associated HTML labels. */
  get labels(): NodeListOf<HTMLLabelElement> { return this.#internals.labels as NodeListOf<HTMLLabelElement>; }
  /** Current constraint validation flags. */
  get validity() { return this.#internals.validity; }
  /** Current validation error, or an empty string. */
  get validationMessage() { return this.#internals.validationMessage; }
  /** Whether the editor participates in constraint validation. */
  get willValidate() { return this.#internals.willValidate; }
  /** Set a custom form error. Pass an empty string to clear it. */
  setCustomValidity(message: string) { this.#customError = String(message); this.#syncForm(); }
  /** Check constraints without opening a browser message. */
  checkValidity() { return this.#internals.checkValidity(); }
  /** Ask the browser to show any validation error. */
  reportValidity() { return this.#internals.reportValidity(); }

  formResetCallback() {
    this.#dirty = false;
    this.#load(this.defaultValue, true);
    this.#committed = this.value;
    this.setSelectionRange(0, 0);
  }
  formStateRestoreCallback(state: string | File | FormData | null) {
    if (typeof state === "string") this.value = state;
  }
  formDisabledCallback(disabled: boolean) {
    this.#formDisabled = disabled;
    this.#syncEditable();
  }

  /** Plugin switches. Use -name to disable a plugin or none to start with none. */
  get plugins(): string { return this.getAttribute("plugins") ?? ""; }
  set plugins(value: string | null) {
    if (value == null) this.removeAttribute("plugins");
    else this.setAttribute("plugins", value);
  }
  /** Names of currently active plugins. */
  getPlugins() { return [...this.#plugins.active.keys()]; }
  /** Access an active plugin's API. Extend TintPluginMap to type custom APIs. */
  getPlugin<K extends string>(name: K): (K extends keyof TintPluginMap ? TintPluginMap[K] : unknown) | undefined {
    return this.#plugins.active.get(name)?.instance.api as K extends keyof TintPluginMap ? TintPluginMap[K] : unknown;
  }

  /** Active keyboard bindings by command name. */
  getShortcuts() { return this.#plugins.shortcuts.list(); }
  /** Set to none to disable shortcuts. Editing keys still work. */
  get shortcuts(): string { return this.getAttribute("shortcuts") ?? ""; }
  set shortcuts(value: string | null) { this.#setLayout("shortcuts", value); }
  /** Pin a color scheme or inherit it from the surrounding page. */
  get theme(): "auto" | "light" | "dark" {
    const theme = this.getAttribute("theme");
    return theme === "light" || theme === "dark" ? theme : "auto";
  }
  set theme(value: "auto" | "light" | "dark" | null) { this.#setLayout("theme", value); }
  /** Layout for the floating selection toolbar. */
  get bubbleMenu(): string[] { return this.#layout("bubble-menu", defaults.bubbleMenu); }
  set bubbleMenu(value: string | readonly TintToolbarItem[] | null | undefined) { this.#setLayout("bubble-menu", value); }
  /** Visible commands and separators. Assign a string, array, or null to reset. */
  get toolbar(): string[] { return this.#layout("toolbar", defaults.toolbar); }
  set toolbar(layout: string | readonly TintToolbarItem[] | null | undefined) { this.#setLayout("toolbar", layout); }
  #layout(attr: string, fallback: string) {
    const raw = this.getAttribute(attr);
    const layout = (raw === null || (attr === "bubble-menu" && !raw.trim()) ? fallback : raw).trim();
    if (layout.toLowerCase() === "none") return [];
    const available = this.isConnected ? this.#plugins.commands : new Set(
      [...page.buttons.keys(), ...this.#plugins.local.buttons.keys(),
        ...[...this.#plugins.enabled(this.plugins, this.mobileFullscreen, this.hasAttribute("bubble-menu")).values()]
          .flatMap(plugin => [...Object.keys(plugin.commands ?? {}), ...Object.keys(plugin.buttons ?? {})])],
    );
    return layout.split("|").map((group) => group.trim().split(/\s+/)
      .map((name) => aliases.get(name) ?? name)
      .filter((name) => available.has(name)))
      .filter((group) => group.length)
      .flatMap((group, index) => index ? ["|", ...group] : group);
  }
  #setLayout(name: string, layout: string | readonly string[] | null | undefined) {
    if (layout == null) this.removeAttribute(name);
    else this.setAttribute(name, Array.isArray(layout) ? layout.join(" ") : String(layout));
  }

  /** Merge per-editor configuration over the page defaults. */
  setup(options: TintSetup = {}) {
    this.#plugins.local.apply(options);
    this.#syncPlugins();
  }
  /** Apply per-editor settings; may also be assigned before the element upgrades. */
  set options(options: TintSetup) { this.setup(options); }
  /** Translate a label with optional placeholder values. */
  get t() { return this.#translate; }

  #lookupLabel(name: string, vars: Record<string, string | number> = {}) {
    const label = this.#plugins.local.labels.get(name) ?? page.labels.get(name) ?? this.#plugins.labels.get(name)
      ?? this.#plugins.commands.get(name)?.command.label
      ?? (Object.hasOwn(defaultLabels, name) ? defaultLabels[name] : undefined);
    if (label === undefined) return name;
    if (typeof label === "function") return label(vars);
    return label.replace(/\{(\w+)\}/g, (match, key: string) => Object.hasOwn(vars, key) ? String(vars[key]) : match);
  }

  #syncPlugins = () => {
    if (!this.isConnected) return;
    const changed = this.#plugins.sync({
      editor: this, root: this.#root, surface: this.#textarea, frame: this.#frame, toolbar: this.#toolbar, t: this.t,
      isEditable: () => this.#canEdit,
      canInsert: () => this.#canInsert,
      replace: (text, range, focus) => this.#canInsert && this.#replace(text, range, focus),
      restoreHistory: action => this.#canInsert && this.#restoreHistory(action),
      syncForm: () => this.#syncForm(),
      renderToolbar: (bar, layout) => renderToolbar(this, this.#plugins, bar, layout),
      commitChange: () => this.#commitChange(),
      withInternalFocus: fn => {
        const previous = this.#internalFocus;
        this.#internalFocus = true;
        try { fn(); } finally { this.#internalFocus = previous; }
      },
    });
    if (!changed) return;
    this.#theme.apply(this.style, this.#plugins.local);
    renderToolbar(this, this.#plugins, this.#toolbar, this.toolbar);
    this.#syncLabel();
    this.#lastUpdate = undefined;
    this.#syncEditable();
  };

  /** Read the current source. */
  getMarkdown() { return this.value; }
  /** Replace the current source without firing input or change. */
  setMarkdown(markdown: string | null | undefined) { this.value = markdown; }
  /** Focus the textarea, opening mobile editing when needed. */
  focus(options?: FocusOptions) {
    for (const { instance } of this.#plugins.active.values()) if (instance.focus?.(options)) return;
    this.#textarea.focus(options);
  }
  /** First selected offset, or caret position. */
  get selectionStart() { return this.#textarea.selectionStart; }
  /** Offset immediately after the selection. */
  get selectionEnd() { return this.#textarea.selectionEnd; }
  /** Direction of the current selection. */
  get selectionDirection(): SelectionDirection { return this.#textarea.selectionDirection; }
  /** Select a source range or place the caret. */
  setSelectionRange(start: number, end: number, direction?: SelectionDirection) {
    this.#textarea.setSelectionRange(start, end, direction);
    this.#selectionChanged();
  }
  /** Read selected Markdown. */
  getSelectedText() { return this.value.slice(this.selectionStart, this.selectionEnd); }
  /** Check the active state of a command at the selection. */
  isActive(name: string, { level }: { level?: HeadingLevel } = {}): boolean {
    if (name === "heading" && level == null) return [1, 2, 3, 4, 5, 6].some(n => this.isActive(`h${n}`));
    const key = name === "heading" ? `h${level}` : aliases.get(name) ?? name;
    return this.#plugins.commands.get(key)?.command.isActive?.(this) ?? false;
  }

  /** Replace the selection with text as one undoable edit. */
  insertText(text: string | null | undefined) {
    return this.#canInsert && this.#replace(String(text ?? ""));
  }
  /** Insert image Markdown through the active image plugin. */
  insertImage(url: string | URL, alt = ""): boolean {
    return this.#canInsert && (this.getPlugin("image")?.insertImage?.(url, String(alt)) ?? false);
  }
  /** Run a command. Link and image open their dialogs when no URL is given. */
  exec(name: TintCommand | TintCommandAlias | (string & Record<never, never>), arg?: string | URL): boolean {
    const entry = this.#plugins.commands.get(aliases.get(name) ?? name);
    if (!entry || !this.isConnected || this.#textarea.disabled || this.#blocked) return false;
    if ((this.readOnly && !entry.command.allowReadOnly) || entry.command.isEnabled?.(this) === false) return false;
    return entry.run(arg) !== false;
  }

  get #canEdit() {
    return this.isConnected && !this.#formDisabled && !this.disabled && !this.readOnly;
  }
  get #canInsert() {
    return this.#canEdit && !this.#blocked;
  }
  get #blocked() {
    for (const { instance } of this.#plugins.active.values()) if (instance.blocksEditing?.()) return true;
    return false;
  }

  #load(value: string | null | undefined, reset = false) {
    const text = String(value ?? "").replace(/\r\n?/g, "\n");
    if (!reset && this.value === text) return;
    this.#plugins.notify("reset");
    this.#history.clear();
    this.#pendingInput = this.#composition = undefined;
    this.#textarea.value = text;
    this.#committed = this.value;
    this.#syncForm();
    this.#syncPressed();
  }

  #syncForm() {
    const changed = this.value !== this.#observed.value;
    this.#observed = this.#snapshot();
    this.#internals.setFormValue(this.value);
    const { validity } = this.#textarea;
    if (validity.valueMissing || this.#customError) {
      let anchor: HTMLElement | undefined;
      for (const { instance } of this.#plugins.active.values()) anchor ??= instance.validationAnchor?.();
      this.#internals.setValidity({ valueMissing: validity.valueMissing, customError: !!this.#customError },
        this.#customError || this.t("valueMissing"), anchor ?? this.#textarea);
    } else {
      this.#internals.setValidity({});
    }
    if (changed) this.#plugins.notify("contentChanged");
  }

  #syncEditable() {
    this.#textarea.disabled = this.#formDisabled || this.disabled;
    this.#textarea.readOnly = this.readOnly;
    this.#textarea.required = this.required;
    this.#plugins.notify("editableChanged");
    this.#syncPressed();
    this.#syncForm();
  }

  #syncLabel() {
    const root = this.getRootNode() as Document | DocumentFragment;
    const resolve = (name: string) => (this.getAttribute(name) ?? "").split(/\s+/)
      .map((id) => root.getElementById?.(id)).filter((element) => element != null);
    const labelled = resolve("aria-labelledby");
    const label = this.getAttribute("aria-label");
    const labels = labelled.length ? labelled : label ? [] : [...this.#internals.labels].filter((node): node is HTMLLabelElement => node instanceof HTMLLabelElement);
    if ("ariaLabelledByElements" in this.#textarea) {
      this.#textarea.ariaLabelledByElements = labels.length ? labels : null;
      this.#textarea.ariaDescribedByElements = resolve("aria-describedby");
    }
    const accessibleName = labelled.length || !label
      ? labels.map((element) => element.textContent?.trim()).join(" ") || this.t("markdown")
      : label;
    this.#textarea.setAttribute("aria-label", accessibleName);
    this.#plugins.notify("refresh");
  }

  #commitChange() {
    if (this.value === this.#committed) return;
    this.#committed = this.value;
    this.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
  }

  /** Whether history has a previous edit. */
  get canUndo() { return this.#history.canUndo; }
  /** Whether history has an undone edit to replay. */
  get canRedo() { return this.#history.canRedo; }
  #syncPressed() {
    if (!this.isConnected) return;
    for (const button of this.#root.querySelectorAll<HTMLButtonElement>(".toolbar button[data-command]")) {
      const name = button.dataset.command!;
      const command = this.#plugins.commands.get(name)?.command;
      button.disabled = this.#textarea.disabled;
      button.ariaDisabled = (this.readOnly && !command?.allowReadOnly) || command?.isEnabled?.(this) === false ? "true" : null;
      if (command?.isActive) button.ariaPressed = String(this.isActive(name));
    }
    if (this.#updatePending) return;
    this.#updatePending = true;
    queueMicrotask(() => this.#update());
  }

  #update() {
    this.#updatePending = false;
    if (!this.isConnected) return;
    const state = this.#snapshot();
    const last = this.#lastUpdate;
    if (last?.value !== state.value) this.#metrics = metrics(state.value);
    else if (last.selectionStart === state.selectionStart && last.selectionEnd === state.selectionEnd
      && last.selectionDirection === state.selectionDirection && this.#lastUndo === this.canUndo && this.#lastRedo === this.canRedo) return;
    this.#lastUpdate = state;
    this.#lastUndo = this.canUndo;
    this.#lastRedo = this.canRedo;
    const active: Record<string, boolean> = Object.create(null);
    for (const [name, { command }] of this.#plugins.commands) if (command.isActive) active[name] = this.isActive(name);
    const detail: TintEditorDetail = { ...state, markdown: state.value, ...this.#metrics, active,
      canUndo: this.canUndo, canRedo: this.canRedo };
    for (const name of ["editorupdate", "te:update"]) {
      this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
    }
  }
  #lastUndo = false;
  #lastRedo = false;

  #enter(event: Event) {
    const state = this.#snapshot();
    for (const { plugin } of this.#plugins.active.values()) {
      const edit = plugin.onEnter?.(state);
      if (!edit) continue;
      event.preventDefault();
      this.#replace(edit.text, edit);
      return true;
    }
    return false;
  }

  #shortcut(event: KeyboardEvent) {
    if (event.defaultPrevented || this.#textarea.disabled || this.#blocked || event.isComposing
      || event.keyCode === 229 || this.#composition?.active) return;
    if (this.#canInsert && !(event.metaKey || event.ctrlKey || event.altKey)) {
      if (event.key === "Enter" && !event.shiftKey) this.#enter(event);
      if (event.key === "Tab") {
        for (const { plugin } of this.#plugins.active.values()) {
          const edit = plugin.onTab?.(this.#snapshot(), event.shiftKey);
          if (!edit) continue;
          event.preventDefault();
          this.#replace(edit.text, edit);
          return;
        }
        return;
      }
    }
    if (event.defaultPrevented) return;
    const name = this.#plugins.shortcuts.lookup(event);
    if (!name || (this.readOnly && !this.#plugins.commands.get(name)?.command.allowReadOnly)) return;
    event.preventDefault();
    this.exec(name);
  }

  #replace(text: string, {
    start = this.selectionStart,
    end = this.selectionEnd,
    direction = this.selectionDirection,
    selectStart,
    selectEnd,
    selectDirection = direction,
  }: ReplacementRange = {}, focus = true) {
    const before = this.#snapshot();
    text = text.replace(/\r\n?/g, "\n");
    if (focus) this.focus({ preventScroll: true });
    if (text !== before.value.slice(start, end)) this.#textarea.setRangeText(text, start, end, "end");
    this.#textarea.setSelectionRange(selectStart ?? start + text.length, selectEnd ?? start + text.length, selectDirection);
    const after = this.#snapshot();
    this.#pendingInput = this.#composition = undefined;
    if (before.value === after.value) {
      this.#selectionChanged();
      return false;
    }
    this.#history.record(before, after);
    this.#notifyEdit("insertReplacementText", text);
    return true;
  }

  #snapshot(): EditorSnapshot {
    const { value, selectionStart, selectionEnd, selectionDirection } = this.#textarea;
    return { value, selectionStart, selectionEnd, selectionDirection };
  }

  #selectionChanged() {
    if (this.value === this.#observed.value) this.#observed = this.#snapshot();
    this.#syncPressed();
  }

  #beforeInput(event: InputEvent) {
    if (!event.defaultPrevented && this.#canInsert && event.inputType === "insertParagraph"
      && event.cancelable && !event.isComposing && !this.#composition?.active && this.#enter(event)) return;
    const command = historyCommands.get(event.inputType);
    if (command && event.cancelable && !event.defaultPrevented) {
      event.preventDefault();
      this.#pendingInput = undefined;
      if (this.#canInsert) this.#restoreHistory(command);
      return;
    }
    this.#pendingInput = this.#snapshot();
  }

  #onInput(event: InputEvent) {
    const before = this.#pendingInput ?? this.#observed;
    this.#pendingInput = undefined;
    const { inputType, isComposing, timeStamp, composed } = event;
    const historyCommand = historyCommands.get(inputType);
    if (historyCommand) {
      // Some browser-driven history actions can't be canceled in beforeinput.
      event.stopPropagation();
      this.#writeSnapshot(before);
      if (this.#canInsert) this.#restoreHistory(historyCommand);
      return;
    }

    const after = this.#snapshot();
    const composition = this.#composition;
    const composing = composition && (composition.active || isComposing || /Composition/.test(inputType));
    let group;
    if (composing) {
      group = composition;
    } else {
      this.#composition = undefined;
      if (before.selectionStart === before.selectionEnd && groupedInputs.has(inputType)) group = inputType;
    }
    this.#history.record(before, after, group, timeStamp);
    this.#dirty = true;
    this.#syncForm();
    this.#syncPressed();
    if (!composed && before.value !== after.value) this.#emitInput(inputType || "insertReplacementText", event.data);
  }

  #writeSnapshot({ value, selectionStart, selectionEnd, selectionDirection }: EditorSnapshot) {
    this.#textarea.value = value;
    this.#textarea.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
  }

  #restoreHistory(name: HistoryCommand) {
    const state = this.#history[name]();
    if (!state) return false;
    this.#pendingInput = this.#composition = undefined;
    this.focus({ preventScroll: true });
    this.#writeSnapshot(state);
    this.#notifyEdit(name === "undo" ? "historyUndo" : "historyRedo");
    return true;
  }

  #notifyEdit(inputType: string, data?: string) {
    this.#dirty = true;
    this.#syncForm();
    this.#syncPressed();
    this.#emitInput(inputType, data);
  }

  #emitInput(inputType: string, data: string | null = null) {
    this.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType, data }));
  }
}

// Keep editorupdate local: other elements (including Vanilia) use the same
// event name for a different payload.
interface TintEvents {
  editorupdate: CustomEvent<TintEditorDetail>;
  "te:update": CustomEvent<TintEditorDetail>;
  imageuploaderror: CustomEvent<unknown>;
}
export interface TintEditor {
  addEventListener<K extends keyof TintEvents>(type: K, listener: (this: TintEditor, event: TintEvents[K]) => void, options?: boolean | AddEventListenerOptions): void;
  addEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: TintEditor, event: HTMLElementEventMap[K]) => void, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<K extends keyof TintEvents>(type: K, listener: (this: TintEditor, event: TintEvents[K]) => void, options?: boolean | EventListenerOptions): void;
  removeEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: TintEditor, event: HTMLElementEventMap[K]) => void, options?: boolean | EventListenerOptions): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    "tint-editor": TintEditor;
  }
}

if (!customElements.get("tint-editor")) customElements.define("tint-editor", TintEditor);
