const form = document.querySelector("[data-draft]");
const editor = form.querySelector("tint-editor");
const status = form.querySelector('[role="status"]');

form.addEventListener("submit", (event) => {
  event.preventDefault();
  editor.defaultValue = new FormData(form).get(editor.name);
  status.textContent = "Draft saved until refresh.";
});
form.addEventListener("reset", () => { status.textContent = "Editor reset."; });
editor.addEventListener("input", () => { status.textContent = ""; });
