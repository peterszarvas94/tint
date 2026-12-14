import type { TintEditor } from "./tint-editor.js";

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type TintCommand = "bold" | "italic" | `h${HeadingLevel}`
  | "bulletList" | "orderedList" | "blockquote" | "code" | "codeBlock"
  | "taskList" | "link" | "image" | "undo" | "redo"
  | "strike" | "horizontalRule" | "clearFormatting" | "indent" | "outdent" | "find";

export type TintCommandAlias = "quote" | "makeLink";
export type TintToolbarItem = TintCommand | TintCommandAlias | "|" | (string & Record<never, never>);

export type TintShortcut = string | readonly string[];
export type TintThemeName = "accent" | "accentText" | "surface" | "toolbar" | "border" | "text"
  | "radius" | "spacing" | "padding" | "font" | "fontUi" | "minHeight" | "maxHeight"
  | "buttonPressedBg" | "buttonPressedText" | "buttonPressedBorder" | "hoverBg" | "iconSize"
  | "highlightBg" | "highlightActiveBg";

interface Control {
  label: string;
  /** A named icon or trusted SVG / img markup from the host application. */
  icon?: string;
  text?: string;
  dialog?: boolean;
  allowReadOnly?: boolean;
  isActive?(editor: TintEditor): boolean;
  isEnabled?(editor: TintEditor): boolean;
}

export interface TintButton extends Control {
  shortcut?: TintShortcut;
  run(editor: TintEditor, arg?: string | URL): boolean | void;
}

export interface TintPluginCommand extends Control {
  execute(editor: TintEditor, arg: string | URL | undefined, ctx: TintPluginContext): boolean | void;
}

export interface TintPluginEditor {
  value: string;
  t: (name: TintLabelName | (string & Record<never, never>), vars?: Record<string, string | number>) => string;
  getSelectedText(): string;
  insertText(text: string): boolean;
}

export interface TintPluginContext {
  readonly editor: TintEditor;
  readonly root: ShadowRoot;
  readonly surface: HTMLTextAreaElement;
  readonly frame: HTMLElement;
  readonly toolbar: HTMLElement;
  readonly signal: AbortSignal;
  readonly t: TintPluginEditor["t"];
  isEditable(): boolean;
  canInsert(): boolean;
  replace(text: string, range?: ReplacementRange, focus?: boolean): boolean;
  restoreHistory(action: "undo" | "redo"): boolean;
  syncForm(): void;
  commitChange(): void;
  withInternalFocus(fn: () => void): void;
  /** Publish a plugin-owned status bar item. Empty text removes it. */
  setMetric(key: string, text: string): void;
  /** Render a toolbar using this editor's current commands and settings. */
  renderToolbar(bar: HTMLElement, layout: readonly string[]): void;
}

export interface TintPluginInstance<Api = unknown> {
  api?: Api;
  destroy?(): void;
  refresh?(): void;
  reset?(): void;
  contentChanged?(): void;
  metricsChanged?(metrics: readonly string[]): void;
  editableChanged?(): void;
  focus?(options?: FocusOptions): boolean;
  validationAnchor?(): HTMLElement | undefined;
  blocksEditing?(): boolean;
}

export interface TintPlugin<Api = unknown> {
  name?: string;
  defaultEnabled?: boolean;
  commands?: Record<string, TintPluginCommand>;
  buttons?: Record<string, TintButton>;
  icons?: Record<string, string>;
  labels?: TintLabelMap;
  shortcuts?: Record<string, TintShortcut>;
  onTab?(state: EditorSnapshot, backwards: boolean): MarkdownEdit | undefined;
  onEnter?(state: EditorSnapshot): MarkdownEdit | undefined;
  setup?(ctx: TintPluginContext): void | (() => void) | TintPluginInstance<Api>;
}

export interface TintResourceApi {
  /** Insert a reference or edit the one at the caret. */
  openDialog(): boolean;
  /** Cancel the current dialog. */
  closeDialog(): void;
}

export interface TintImageApi extends TintResourceApi {
  /** Insert an existing URL, without uploading. */
  insertImage(url: string | URL, alt?: string): boolean;
  /** Upload or inline a file and insert it if the selection is still current. */
  insertImageFile(file: File): Promise<boolean>;
  /** Override the upload handler for this activation. */
  setUpload(handler: TintImageUpload): void;
  /** Revert to the editor setting. */
  unsetUpload(): void;
  /** Read the effective handler, or null for inline images. */
  getUpload(): TintImageUpload | null;
}

export interface TintLinkApi extends TintResourceApi {
  /** Insert a link at the selection. */
  insertLink(url: string | URL, text?: string): boolean;
}

export interface TintFullscreenApi {
  /** Focus the editor in full screen on a narrow touchscreen. */
  open(options?: FocusOptions): void;
  /** Return to the preview. */
  close(): void;
  /** Check whether the full-screen dialog is open. */
  isOpen(): boolean;
}

export interface TintBubbleMenuApi {
  /** Dismiss the selection toolbar. */
  hide(): void;
  /** Check whether the selection toolbar is visible. */
  isOpen(): boolean;
}

/** Extend this interface to type the API returned by getPlugin(). */
export interface TintPluginMap {
  image: TintImageApi;
  link: TintLinkApi;
  mobileFullscreen: TintFullscreenApi;
  find: TintFindApi;
  bubbleMenu: TintBubbleMenuApi;
}

export interface TintFindApi {
  /** Open the search bar, initially using the selected text. */
  open(query?: string): void;
  /** Dismiss the search bar. */
  close(): void;
  /** Show or dismiss the search bar. */
  toggle(): void;
  /** Select the next match, wrapping at the end. */
  next(): boolean;
  /** Select the previous match. */
  previous(): boolean;
  /** Replace the current match and advance. */
  replace(text?: string): boolean;
  /** Replace every match in a single undo step. Returns the number changed. */
  replaceAll(text?: string): number;
}

export interface TintEditorDetail extends EditorSnapshot {
  markdown: string;
  words: number;
  images: number;
  active: Record<string, boolean>;
  canUndo: boolean;
  canRedo: boolean;
}

export type TintLabel = string | ((vars: Record<string, string | number>) => string);
export type TintLabelMap = Partial<Record<TintLabelName, TintLabel | null>> & Record<string, TintLabel | null | undefined>;
export type TintLabelName =
  | TintCommand | "insertLink" | "insertImage" | "formatting" | "formattingGroup" | "edit" | "markdown" | "done" | "insert"
  | "cancel" | "linkUrl" | "imageUrl" | "chooseFile" | "noFileChosen" | "orPasteUrl"
  | "altText" | "linkText" | "noTextYet" | "chooseImageFile" | "invalidLinkUrl" | "invalidImageUrl"
  | "invalidImageFile" | "uploadFailed" | "uploading" | "readingImage" | "invalidUploadUrl"
  | "valueMissing" | "editNamed" | "headingMark" | "imageUrlPlaceholder" | "altTextPlaceholder"
  | "linkUrlPlaceholder" | "linkTextPlaceholder" | "editImage" | "editLink" | "save"
  | "search" | "replaceWith" | "replace" | "replaceAll" | "next" | "previous" | "close"
  | "matches" | "noMatches" | "matchCase" | "word" | "words" | "oneImage" | "images" | "selectionMenu";
export type TintLabels = Record<string, string>;
export interface TintSetup {
  /** Translation overrides. A null entry restores the inherited label. */
  labels?: TintLabelMap;
  /** Named icons, as trusted SVG or image markup. */
  icons?: Record<string, string | null | undefined>;
  /** CSS tokens by camelCase name. */
  theme?: Partial<Record<TintThemeName, string | null>>;
  /** Command bindings. Use [] to remove bindings or null to inherit. */
  shortcuts?: Record<string, TintShortcut | null | undefined>;
  /** Custom toolbar actions keyed by command name. */
  buttons?: Record<string, TintButton | null | undefined>;
  /** Enable, disable or replace a plugin by name. */
  plugins?: Record<string, TintPlugin | boolean | null | undefined>;
  /** Handle local images in the app. Pass null to restore inline images. */
  onImageUpload?: TintImageUpload | null;
}

/** Return a relative or HTTP(S) URL for a picked, pasted or dropped image. */
export type TintImageUpload = (file: File) => string | URL | Promise<string | URL>;

export type SelectionDirection = "forward" | "backward" | "none";

export interface SelectedMarkdown {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

export interface EditorSnapshot extends SelectedMarkdown {
  selectionDirection: SelectionDirection;
}

export interface ReplacementRange {
  start?: number;
  end?: number;
  direction?: SelectionDirection;
  selectStart?: number;
  selectEnd?: number;
  selectDirection?: SelectionDirection;
}

export interface MarkdownEdit extends ReplacementRange {
  text: string;
}
