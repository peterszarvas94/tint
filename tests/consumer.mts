import tint, {
  TintEditor, defaults, definePlugin, formatShortcut, getDefinedPlugins, names, setup, undefinePlugin,
  type TintEditorDetail, type TintImageUpload, type TintPlugin, type TintSetup,
} from "tint-editor";

declare module "tint-editor" {
  interface TintPluginMap {
    signature: { sign(): boolean };
  }
}

const editor: TintEditor = document.createElement("tint-editor");
const upload: TintImageUpload = async file => new URL(file.name, document.baseURI);
const config = {
  onImageUpload: upload,
  theme: { accent: "tomato", buttonPressedBg: "white" },
  labels: { words: ({ count }) => `${count} Wörter` },
  icons: { signature: '<img src="/signature.svg" alt="">' },
  shortcuts: { bold: "Mod+B", italic: [], find: null },
  buttons: { sign: { label: "Sign", icon: "signature", run: e => e.getPlugin("signature")?.sign() } },
  plugins: { image: true, headings: null, mobileFullscreen: false },
} satisfies TintSetup;
setup(config);
editor.options = config;
editor.setup({ plugins: { test: { commands: { test: { label: "Test", execute: e => e.insertText("Test") } } } } });
const signature = {
  name: "signature",
  setup({ editor, signal, setMetric }) {
    editor.addEventListener("editorupdate", ({ detail }) => {
      const state: TintEditorDetail = detail;
      setMetric("length", String(state.markdown.length));
    }, { signal });
    return { api: { sign: () => editor.insertText("— Alex") } };
  },
} satisfies TintPlugin<{ sign(): boolean }>;
definePlugin(signature);
tint.setup({ plugins: { signature: true } });
const signed: boolean | undefined = editor.getPlugin("signature")?.sign();
const uploaded: Promise<boolean> | undefined = editor.getPlugin("image")?.insertImageFile(new File([], "a.png"));
editor.getPlugin("find")?.open("hello");
editor.getPlugin("link")?.insertLink("/help");
editor.getPlugin("mobileFullscreen")?.close();
editor.getPlugin("bubbleMenu")?.hide();
editor.addEventListener("te:update", event => editor.setCustomValidity(event.detail.words ? "" : "Required"));
editor.toolbar = ["bold", "|", "sign"];
editor.bubbleMenu = defaults.bubbleMenu;
editor.imageUpload = upload;
editor.onImageUpload = null;
editor.exec("strike");
editor.setSelectionRange(0, 3, "backward");
editor.getShortcuts().bold.map(key => formatShortcut(key));
names.commands.forEach(command => editor.isActive(command));
getDefinedPlugins().forEach(name => editor.getPlugin(name));
undefinePlugin("signature");
// @ts-expect-error The API must retain the plugin's declared return type.
const invalid: number = editor.getPlugin("signature")!.sign();
// @ts-expect-error Invalid theme name.
editor.setup({ theme: { misspelled: "red" } });
// @ts-expect-error Uploads must return URLs.
editor.onImageUpload = () => 1;
// @ts-expect-error Find does not expose the image plugin's API.
editor.getPlugin("find")?.insertImage("/a.png");
