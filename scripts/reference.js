import { resolve } from "node:path";
import { API } from "typescript/unstable/sync";
import * as ts from "typescript/unstable/ast";

// Use the same compiler and project as the package build. Keep the Go server
// independent of Node and escape all descriptions through html/template.
export function reference() {
  const api = new API();
  try {
    const project = api.updateSnapshot({ openProject: resolve("tsconfig.json") }).getProjects()[0];
    const source = file => project.program.getSourceFile(resolve(`src/${file}.ts`)).statements;
    const editor = source("tint-editor").find(ts.isClassDeclaration);
    const result = { properties: [], methods: [], exports: [] };
    function add(group, member, prefix = "") {
      const name = member.name.text;
      const description = ts.getTextOfJSDocComment(member.jsDoc?.[0]?.comment);
      if (!description) throw new Error(`Missing reference description for ${name}`);
      const args = member.parameters?.map(param => param.name.getText() + (param.questionToken || param.initializer ? "?" : ""));
      const signature = args && group !== "properties" ? `(${args.join(", ")})` : "";
      result[group].push({ name: prefix + name + signature, description });
    }
    for (const member of editor.members) {
      const name = member.name?.text;
      if (!name || ts.isPrivateIdentifier(member.name) || name.endsWith("Callback")
        || (ts.isSetAccessorDeclaration(member) && name !== "options")) continue;
      if (ts.isMethodDeclaration(member)) add("methods", member);
      if (ts.isGetAccessorDeclaration(member) || name === "options") {
        add("properties", member, name === "defaultLabels" ? "TintEditor." : "");
      }
    }
    const groups = new Map([
      ["TintSetup", "setup"], ["TintFindApi", "find"], ["TintImageApi", "image"], ["TintResourceApi", "resource"],
      ["TintLinkApi", "link"], ["TintFullscreenApi", "mobileFullscreen"], ["TintBubbleMenuApi", "bubbleMenu"],
    ]);
    for (const node of source("types")) {
      const group = groups.get(node.name?.text);
      if (!group) continue;
      result[group] = [];
      for (const member of node.members) add(group, member);
    }
    for (const group of groups.values()) if (!result[group]?.length) throw new Error(`Missing API group: ${group}`);
    for (const node of [...source("plugins"), ...source("shortcuts")]) {
      if (ts.isFunctionDeclaration(node) && ["definePlugin", "undefinePlugin", "getDefinedPlugins", "setup", "formatShortcut"].includes(node.name.text)) {
        add("exports", node, "tint.");
      }
    }
    return result;
  } finally { api.close(); }
}
