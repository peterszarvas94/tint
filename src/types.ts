export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type TintCommand = "bold" | "italic" | `h${HeadingLevel}`
  | "bulletList" | "orderedList" | "blockquote" | "code" | "codeBlock"
  | "taskList" | "link" | "image" | "undo" | "redo";

export type TintCommandAlias = "quote" | "makeLink";
export type TintToolbarItem = TintCommand | TintCommandAlias | "|" | (string & Record<never, never>);

export interface TintPluginCommand {
  label: string;
  execute(editor: TintPluginEditor): boolean | void;
}

export interface TintPluginEditor {
  value: string;
  t: (name: TintLabelName | (string & Record<never, never>), vars?: Record<string, string | number>) => string;
  getSelectedText(): string;
  insertText(text: string): boolean;
}

export interface TintPlugin {
  commands?: Record<string, TintPluginCommand>;
  labels?: TintLabelMap;
}

export type TintLabel = string | ((vars: Record<string, string | number>) => string);
export type TintLabelMap = Partial<Record<TintLabelName, TintLabel | null>> & Record<string, TintLabel | null | undefined>;
export type TintLabelName =
  | TintCommand | "insertLink" | "insertImage" | "formatting" | "formattingGroup" | "edit" | "markdown" | "done" | "insert"
  | "cancel" | "linkUrl" | "imageUrl" | "chooseFile" | "noFileChosen" | "orPasteUrl"
  | "altText" | "linkText" | "noTextYet" | "chooseImageFile" | "invalidLinkUrl" | "invalidImageUrl"
  | "invalidImageFile" | "uploadFailed" | "uploading" | "readingImage" | "invalidUploadUrl"
  | "valueMissing" | "editNamed" | "headingMark" | "imageUrlPlaceholder" | "altTextPlaceholder"
  | "linkUrlPlaceholder" | "linkTextPlaceholder";
export type TintLabels = Record<string, string>;
export interface TintSetup {
  labels?: TintLabelMap;
  plugins?: Record<string, TintPlugin | null | undefined>;
}

/** Upload a picked, pasted or dropped image and return its public URL. */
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
