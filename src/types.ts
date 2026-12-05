export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type TintCommand = "bold" | "italic" | `h${HeadingLevel}`
  | "bulletList" | "orderedList" | "blockquote" | "code" | "codeBlock"
  | "taskList" | "link" | "image" | "undo" | "redo";

export type TintCommandAlias = "quote" | "makeLink";
export type TintToolbarItem = TintCommand | TintCommandAlias | "|";

/** Upload an image pasted or dropped into the editor; return its public URL. */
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
