import "tabs";

const renderedSanitizer = "Sanitizer" in window
  ? new Sanitizer()
  : null;
renderedSanitizer?.allowElement({
  name: "img",
  attributes: ["src", "alt", "title", "width", "height"],
});

for (const demo of document.querySelectorAll("[data-demo]")) {
  const editor = demo.querySelector("tint-editor");
  const tabs = demo.querySelector("site-tabs");
  const panel = demo.querySelector("#rendered");
  const preview = panel.querySelector("[data-rendered-markdown]");
  const status = panel.querySelector("[role=status]");
  let request;

  function showStatus(message) {
    status.hidden = !message;
    status.textContent = message;
  }

  async function update() {
    request?.abort();
    if (panel.hidden) return;
    const markdown = editor.value;
    preview.replaceChildren();
    if (!markdown.trim()) {
      showStatus("The editor is empty.");
      return;
    }

    request = new AbortController();
    const { signal } = request;
    showStatus("Rendering…");
    try {
      const response = await fetch("/api/demos/render", {
        method: "POST",
        body: markdown,
        signal,
      });
      if (!response.ok) throw new Error("Could not render Markdown");
      const html = await response.text();
      if (signal.aborted) return;
      // The server renders with Goldmark's safe defaults, including for browsers without setHTML.
      if ("setHTML" in preview) preview.setHTML(html, { sanitizer: renderedSanitizer });
      else preview.innerHTML = html;
      showStatus(preview.firstElementChild ? "" : "Nothing to render.");
    } catch {
      if (!signal.aborted) showStatus("Could not render Markdown.");
    }
  }

  tabs.addEventListener("tabchange", update);
  // A dropped image can finish uploading after the user opens Rendered.
  editor.addEventListener("input", () => {
    if (!panel.hidden) update();
  });
  if (!panel.hidden) window.addEventListener("load", update, { once: true });
}
