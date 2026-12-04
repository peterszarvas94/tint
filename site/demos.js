import "tabs";

for (const demo of document.querySelectorAll("[data-demo]")) {
  const editor = demo.querySelector("tint-editor");
  const tabs = demo.querySelector("site-tabs");
  const panel = demo.querySelector("[data-output-panel]");
  const code = panel.querySelector("code");
  const status = panel.querySelector("[role=status]");

  function update() {
    if (panel.hidden) return;
    const markdown = editor.value ?? "";
    code.textContent = markdown;
    status.textContent = markdown ? "Current Markdown source" : "The editor is empty.";
  }

  editor.addEventListener("input", update);
  tabs.addEventListener("tabchange", update);
  window.addEventListener("load", update, { once: true });
  void customElements.whenDefined("tint-editor").then(update);
}
