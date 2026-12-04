import { icon, styles } from "./appearance.js";
import { activeCommands, commands, destination, resourceMarkup } from "./commands.js";
import { EditHistory } from "./history.js";

const defaultToolbar = "bold italic | h1 h2 h3 | bulletList orderedList blockquote | code codeBlock | link image | undo redo";
const nativeFocusgroup = "focusGroup" in HTMLElement.prototype;
const aliases = new Map([
  ["quote", "blockquote"],
  ["makeLink", "link"],
]);
const historyCommands = new Map([["historyUndo", "undo"], ["historyRedo", "redo"]]);
const groupedInputs = new Set(["insertText", "deleteContentBackward", "deleteContentForward"]);

const template = document.createElement("template");
template.innerHTML = `
  <style>${styles}</style>
  <div class="frame" part="frame">
    <div class="toolbar" part="toolbar" role="toolbar" aria-label="Formatting"
      aria-controls="source" focusgroup="toolbar wrap"></div>
    <textarea id="source" part="textarea" rows="9"></textarea>
  </div>
  <dialog part="dialog" aria-labelledby="resource-title">
    <form method="dialog">
      <h1 id="resource-title"></h1>
      <label>URL <input name="url" required autofocus inputmode="url"
        autocomplete="off" autocapitalize="none" spellcheck="false"></label>
      <label><span id="resource-label"></span><input name="label"></label>
      <div class="dialog-actions">
        <button type="button" value="cancel">Cancel</button>
        <button type="submit" value="insert">Insert</button>
      </div>
    </form>
  </dialog>
`;

export class TintEditor extends HTMLElement {
  static formAssociated = true;
  static observedAttributes = ["value", "required", "readonly", "disabled", "placeholder",
    "rows", "toolbar", "aria-label", "aria-labelledby", "aria-describedby"];

  #internals = this.attachInternals();
  #root = this.attachShadow({ mode: "open", delegatesFocus: true });
  #textarea;
  #toolbar;
  #dialog;
  #url;
  #label;
  #pending;
  #dirty = false;
  #formDisabled = false;
  #history = new EditHistory();
  #observed;
  #pendingInput;
  #composition;
  #committed = "";
  #buttons = [];

  constructor() {
    super();
    this.#root.append(template.content.cloneNode(true));
    this.#internals.role = "group";
    this.#textarea = this.#root.querySelector("textarea");
    this.#toolbar = this.#root.querySelector(".toolbar");
    this.#dialog = this.#root.querySelector("dialog");
    this.#url = this.#dialog.querySelector('[name="url"]');
    this.#label = this.#dialog.querySelector('[name="label"]');
    this.#observed = this.#snapshot();

    this.#textarea.addEventListener("beforeinput", (event) => this.#beforeInput(event));
    this.#textarea.addEventListener("input", (event) => this.#onInput(event));
    this.#textarea.addEventListener("compositionstart", () => {
      this.#composition = { active: true };
    });
    this.#textarea.addEventListener("compositionend", () => {
      if (this.#composition) this.#composition.active = false;
    });
    this.#textarea.addEventListener("select", () => this.#selectionChanged());
    this.#textarea.addEventListener("selectionchange", () => this.#selectionChanged());
    this.#textarea.addEventListener("keydown", (event) => this.#shortcut(event));
    this.#root.addEventListener("focusout", ({ relatedTarget }) => {
      if (relatedTarget && this.#root.contains(relatedTarget)) return;
      if (this.value === this.#committed) return;
      this.#committed = this.value;
      this.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    });
    this.addEventListener("click", (event) => {
      // Label activation targets the host directly.
      if (event.composedPath()[0] === this) this.focus();
    });

    this.#toolbar.addEventListener("click", ({ target }) => {
      const button = target.closest("button");
      if (button) this.exec(button.dataset.command);
    });
    if (!nativeFocusgroup) {
      this.#toolbar.addEventListener("focusin", ({ target }) => {
        for (const button of this.#buttons) button.tabIndex = button === target ? 0 : -1;
      });
      this.#toolbar.addEventListener("keydown", (event) => this.#moveToolbarFocus(event));
    }

    this.#dialog.addEventListener("submit", (event) => this.#submitResource(event));
    this.#dialog.querySelector('[value="cancel"]').addEventListener("click", () => this.#closeDialog());
    this.#dialog.addEventListener("input", (event) => {
      event.stopPropagation();
      this.#url.setCustomValidity("");
    });
    this.#dialog.addEventListener("close", () => {
      if (!this.#dialog.open) this.#pending = undefined;
    });
  }

  connectedCallback() {
    // Preserve properties assigned by an embedder before the module loaded.
    for (const name of ["name", "defaultValue", "value", "toolbar", "disabled", "readOnly", "required", "placeholder", "rows"]) {
      if (!Object.hasOwn(this, name)) continue;
      const value = this[name];
      delete this[name];
      this[name] = value;
    }
    this.#renderToolbar();
    this.#syncLabel();
    this.#syncEditable();
  }

  disconnectedCallback() { this.#closeDialog(); }

  attributeChangedCallback(name, previous, next) {
    if (previous === next) return;
    switch (name) {
      case "value":
        if (!this.#dirty) this.#load(this.defaultValue);
        break;
      case "toolbar":
        if (this.isConnected) this.#renderToolbar();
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
        break;
      default:
        this.#syncEditable();
    }
  }

  get value() { return this.#textarea.value; }
  set value(value) {
    this.#dirty = true;
    this.#load(value);
  }
  get defaultValue() { return this.getAttribute("value") ?? ""; }
  set defaultValue(value) { this.setAttribute("value", value ?? ""); }
  get name() { return this.getAttribute("name") ?? ""; }
  set name(value) { this.setAttribute("name", value); }
  get disabled() { return this.hasAttribute("disabled"); }
  set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }
  get readOnly() { return this.hasAttribute("readonly"); }
  set readOnly(value) { this.toggleAttribute("readonly", Boolean(value)); }
  get required() { return this.hasAttribute("required"); }
  set required(value) { this.toggleAttribute("required", Boolean(value)); }
  get placeholder() { return this.#textarea.placeholder; }
  set placeholder(value) { this.setAttribute("placeholder", value); }
  get rows() { return this.#textarea.rows; }
  set rows(value) { this.setAttribute("rows", value); }

  get form() { return this.#internals.form; }
  get labels() { return this.#internals.labels; }
  get validity() { return this.#internals.validity; }
  get validationMessage() { return this.#internals.validationMessage; }
  get willValidate() { return this.#internals.willValidate; }
  checkValidity() { return this.#internals.checkValidity(); }
  reportValidity() { return this.#internals.reportValidity(); }

  formResetCallback() {
    this.#dirty = false;
    this.#clearHistory();
    this.#load(this.defaultValue);
    this.#committed = this.value;
    this.#closeDialog();
    this.setSelectionRange(0, 0);
  }
  formStateRestoreCallback(state) {
    if (typeof state === "string") this.value = state;
  }
  formDisabledCallback(disabled) {
    this.#formDisabled = disabled;
    this.#syncEditable();
  }

  get toolbar() {
    const layout = (this.getAttribute("toolbar") ?? defaultToolbar).trim();
    if (layout.toLowerCase() === "none") return [];
    return layout.split("|").map((group) => group.trim().split(/\s+/)
      .map((name) => aliases.get(name) ?? name)
      .filter((name) => Object.hasOwn(commands, name)))
      .filter((group) => group.length)
      .flatMap((group, index) => index ? ["|", ...group] : group);
  }
  set toolbar(layout) {
    if (layout == null) this.removeAttribute("toolbar");
    else this.setAttribute("toolbar", Array.isArray(layout) ? layout.join(" ") : layout);
  }

  getMarkdown() { return this.value; }
  setMarkdown(markdown) { this.value = markdown; }
  focus(options) { this.#textarea.focus(options); }
  get selectionStart() { return this.#textarea.selectionStart; }
  get selectionEnd() { return this.#textarea.selectionEnd; }
  get selectionDirection() { return this.#textarea.selectionDirection; }
  setSelectionRange(start, end, direction) {
    this.#textarea.setSelectionRange(start, end, direction);
    this.#selectionChanged();
  }
  getSelectedText() { return this.value.slice(this.selectionStart, this.selectionEnd); }
  isActive(name, { level } = {}) {
    const command = name === "heading" ? `h${level}` : aliases.get(name) ?? name;
    const active = activeCommands(this.#textarea);
    return name === "heading" && level == null
      ? [1, 2, 3, 4, 5, 6].some((n) => active[`h${n}`])
      : Object.hasOwn(active, command) && active[command];
  }

  insertText(text) {
    return this.#canEdit && !this.#dialog.open && this.#replace(String(text ?? ""));
  }
  insertImage(url, alt = "") {
    return this.#canEdit && !this.#dialog.open && this.#insertResource("image", url, String(alt));
  }
  exec(name, arg) {
    name = aliases.get(name) ?? name;
    if (!this.#canEdit || this.#dialog.open || !Object.hasOwn(commands, name)) return false;
    const command = commands[name];
    if (command.dialog) {
      if (arg === undefined) return this.#openResource(name);
      return this.#insertResource(name, arg, this.getSelectedText());
    }

    if (!command.edit) return this.#restoreHistory(name);
    const edit = command.edit(this.#snapshot());
    return edit ? this.#replace(edit.text, edit) : false;
  }

  get #canEdit() {
    return this.isConnected && !this.#formDisabled && !this.disabled && !this.readOnly;
  }

  #load(value) {
    const text = String(value ?? "").replace(/\r\n?/g, "\n");
    if (this.value === text) return;
    this.#clearHistory();
    this.#textarea.value = text;
    this.#committed = this.value;
    this.#syncForm();
    this.#syncPressed();
    this.#closeDialog();
  }

  #syncForm() {
    this.#observed = this.#snapshot();
    this.#internals.setFormValue(this.value);
    const { validity, validationMessage } = this.#textarea;
    if (validity.valueMissing) {
      this.#internals.setValidity({ valueMissing: true }, validationMessage, this.#textarea);
    } else {
      this.#internals.setValidity({});
    }
  }

  #syncEditable() {
    this.#textarea.disabled = this.#formDisabled || this.disabled;
    this.#textarea.readOnly = this.readOnly;
    this.#textarea.required = this.required;
    for (const button of this.#buttons) {
      button.disabled = this.#textarea.disabled;
      if (this.readOnly) button.setAttribute("aria-disabled", "true");
      else button.removeAttribute("aria-disabled");
    }
    this.#syncForm();
    if (!this.#canEdit) this.#closeDialog();
  }

  #syncLabel() {
    const root = this.getRootNode();
    const resolve = (name) => (this.getAttribute(name) ?? "").split(/\s+/)
      .map((id) => root.getElementById?.(id)).filter(Boolean);
    const labelled = resolve("aria-labelledby");
    const label = this.getAttribute("aria-label");
    const labels = labelled.length ? labelled : label ? [] : [...this.labels];
    if ("ariaLabelledByElements" in this.#textarea) {
      this.#textarea.ariaLabelledByElements = labels.length ? labels : null;
      this.#textarea.ariaDescribedByElements = resolve("aria-describedby");
    }
    this.#textarea.setAttribute("aria-label", labelled.length || !label
      ? labels.map((element) => element.textContent.trim()).join(" ") || "Markdown"
      : label);
  }

  #renderToolbar() {
    const layout = this.toolbar;
    this.#toolbar.replaceChildren();
    this.#toolbar.hidden = !layout.length;
    this.#buttons = [];
    let group;
    for (const name of layout) {
      if (name === "|" || !group) {
        group = this.ownerDocument.createElement("div");
        group.className = "group";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", `Formatting group ${this.#toolbar.children.length + 1}`);
        if (name === "|") {
          const separator = this.ownerDocument.createElement("span");
          separator.className = "separator";
          separator.setAttribute("role", "separator");
          separator.setAttribute("aria-orientation", "vertical");
          group.append(separator);
        }
        this.#toolbar.append(group);
        if (name === "|") continue;
      }

      const command = commands[name];
      const button = this.ownerDocument.createElement("button");
      button.type = "button";
      button.dataset.command = name;
      button.title = command.label;
      button.setAttribute("aria-label", command.label);
      if (command.dialog) button.setAttribute("aria-haspopup", "dialog");
      if (command.format || command.level || command.active) button.setAttribute("aria-pressed", "false");
      if (!nativeFocusgroup) button.tabIndex = this.#buttons.length ? -1 : 0;
      button.innerHTML = icon(name);
      group.append(button);
      this.#buttons.push(button);
    }
    this.#syncEditable();
    this.#syncPressed();
  }

  #syncPressed() {
    if (!this.#buttons.length) return;
    const active = activeCommands(this.#textarea);
    for (const button of this.#buttons) {
      if (button.hasAttribute("aria-pressed")) {
        button.setAttribute("aria-pressed", String(active[button.dataset.command]));
      }
    }
  }

  #moveToolbarFocus(event) {
    const { key, target } = event;
    const index = this.#buttons.indexOf(target);
    if (index < 0 || !["Home", "End", "ArrowLeft", "ArrowRight"].includes(key)) return;
    const last = this.#buttons.length - 1;
    const rtl = getComputedStyle(this.#toolbar).direction === "rtl";
    const step = (key === "ArrowRight") !== rtl ? 1 : -1;
    const next = key === "Home" ? 0 : key === "End" ? last : (index + step + last + 1) % (last + 1);
    event.preventDefault();
    this.#buttons[next].focus();
  }

  #shortcut(event) {
    if (event.defaultPrevented || !this.#canEdit || this.#dialog.open || event.isComposing
      || this.#composition?.active || !(event.metaKey || event.ctrlKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    let name;
    if (key === "z") name = event.shiftKey ? "redo" : "undo";
    else if (key === "y" && event.ctrlKey && !event.metaKey && !event.shiftKey) name = "redo";
    else if (!event.shiftKey) name = { b: "bold", i: "italic", k: "link" }[key];
    if (!name) return;
    event.preventDefault();
    this.exec(name);
  }

  #openResource(name) {
    this.#pending = {
      name, start: this.selectionStart, end: this.selectionEnd, direction: this.selectionDirection,
    };
    this.#dialog.querySelector("h1").textContent = commands[name].label;
    this.#dialog.querySelector("#resource-label").textContent = name === "image" ? "Alt text" : "Link text";
    this.#dialog.returnValue = "";
    this.#url.value = "";
    this.#url.setCustomValidity("");
    this.#label.value = this.getSelectedText().replace(/\n/g, " ");
    this.#dialog.showModal();
    return true;
  }

  #submitResource(event) {
    event.preventDefault();
    const pending = this.#pending;
    if (!pending || !this.#canEdit) return;
    const url = this.#url.value.trim();
    const image = pending.name === "image";
    const safeDestination = destination(url, image);
    if (!safeDestination) {
      this.#url.setCustomValidity("Enter a valid URL.");
      this.#url.reportValidity();
      return;
    }
    const markup = resourceMarkup(safeDestination, this.#label.value || (image ? "" : url), image);
    this.#closeDialog();
    this.#replace(markup, pending);
  }

  #closeDialog() {
    this.#pending = undefined;
    if (this.#dialog.open) this.#dialog.close();
  }

  #insertResource(name, url, label) {
    const image = name === "image";
    const safeDestination = url == null ? null : destination(url, image);
    if (!safeDestination) return false;
    return this.#replace(resourceMarkup(safeDestination, label || (image ? "" : String(url).trim()), image));
  }

  #replace(text, {
    start = this.selectionStart,
    end = this.selectionEnd,
    direction = this.selectionDirection,
    selectStart,
    selectEnd,
    selectDirection = direction,
  } = {}) {
    const before = this.#snapshot();
    text = text.replace(/\r\n?/g, "\n");
    this.focus({ preventScroll: true });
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

  #snapshot() {
    const { value, selectionStart, selectionEnd, selectionDirection } = this.#textarea;
    return { value, selectionStart, selectionEnd, selectionDirection };
  }

  #selectionChanged() {
    if (this.value === this.#observed.value) this.#observed = this.#snapshot();
    this.#syncPressed();
  }

  #clearHistory() {
    this.#history.clear();
    this.#pendingInput = this.#composition = undefined;
  }

  #beforeInput(event) {
    const command = historyCommands.get(event.inputType);
    if (command && event.cancelable && !event.defaultPrevented) {
      event.preventDefault();
      this.#pendingInput = undefined;
      this.exec(command);
      return;
    }
    this.#pendingInput = this.#snapshot();
  }

  #onInput(event) {
    const before = this.#pendingInput ?? this.#observed;
    this.#pendingInput = undefined;
    const { inputType, isComposing, timeStamp, composed } = event;
    const historyCommand = historyCommands.get(inputType);
    if (historyCommand) {
      // Some browser-driven history actions can't be canceled in beforeinput.
      event.stopPropagation();
      this.#writeSnapshot(before);
      this.exec(historyCommand);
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

  #writeSnapshot({ value, selectionStart, selectionEnd, selectionDirection }) {
    this.#textarea.value = value;
    this.#textarea.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
  }

  #restoreHistory(name) {
    const state = this.#history[name]();
    if (!state) return false;
    this.#pendingInput = this.#composition = undefined;
    this.focus({ preventScroll: true });
    this.#writeSnapshot(state);
    this.#notifyEdit(name === "undo" ? "historyUndo" : "historyRedo");
    return true;
  }

  #notifyEdit(inputType, data) {
    this.#dirty = true;
    this.#syncForm();
    this.#syncPressed();
    this.#emitInput(inputType, data);
  }

  #emitInput(inputType, data = null) {
    this.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType, data }));
  }
}

if (!customElements.get("tint-editor")) customElements.define("tint-editor", TintEditor);
