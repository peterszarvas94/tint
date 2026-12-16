const renderedSanitizer = "Sanitizer" in window
  ? new Sanitizer()
  : null;
renderedSanitizer?.allowElement({
  name: "img",
  attributes: ["src", "alt", "title", "width", "height"],
});

const panel = document.querySelector("#rendered");
const frame = document.querySelector(".docs-example iframe");

function connect(root) {
  const editor = root.querySelector("tint-editor");
  const preview = panel.querySelector("[data-rendered-markdown]");
  const status = panel.querySelector("[role=status]");
  let request;

  function showStatus(message) {
    status.hidden = !message;
    status.textContent = message;
  }

  async function update() {
    request?.abort();
    if (!panel.open) return;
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
      const response = await fetch(new URL("../api/demos/render", import.meta.url), {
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

  panel.addEventListener("toggle", update);
  // An upload can finish while the rendered view is open.
  editor.addEventListener("input", update);
  update();
}

if (frame) {
  // The classic script owns its own custom element registry.
  window.addEventListener("load", () => {
    const root = frame.contentDocument;
    const syncTheme = () => { root.documentElement.style.colorScheme = document.documentElement.dataset.theme; };
    syncTheme();
    new MutationObserver(syncTheme).observe(document.documentElement, { attributeFilter: ["data-theme"] });
    // Let Tint's mobile dialog fill the screen even inside the isolated preview.
    const dialog = root.querySelector("tint-editor").shadowRoot.querySelector('[part="fullscreen"]');
    function resize() {
      frame.toggleAttribute("data-fullscreen", dialog.open);
      frame.style.height = dialog.open ? "" : `${root.body.offsetHeight}px`;
    }
    new MutationObserver(resize).observe(dialog, { attributeFilter: ["open"] });
    new ResizeObserver(resize).observe(root.body);
    connect(root);
  });
} else {
  connect(document);
}
