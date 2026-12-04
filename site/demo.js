import "../tint-editor.js";

const form = document.querySelector("[data-draft]");
const editor = form.querySelector("tint-editor");
const status = form.querySelector('[role="status"]');
const key = "tint-demo-draft";

try {
  const saved = localStorage.getItem(key);
  if (saved !== null) {
    editor.value = saved;
    status.textContent = "Saved draft loaded.";
  }
} catch {
  status.textContent = "Browser storage is unavailable.";
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const markdown = new FormData(form).get(editor.name);
  try {
    localStorage.setItem(key, markdown);
    status.textContent = "Draft saved in this browser.";
  } catch {
    status.textContent = "Could not save the draft in this browser.";
  }
});
form.addEventListener("reset", () => { status.textContent = "Editor reset."; });
editor.addEventListener("input", () => { status.textContent = ""; });
