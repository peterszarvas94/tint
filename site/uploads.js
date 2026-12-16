let session;
// This file is loaded both as a classic script and as a module.
const api = new URL("../api/", (document.currentScript || document.querySelector('script[src$="/site/uploads.js"]')).src);

async function startSession() {
  const res = await fetch(new URL("demos/session", api), { method: "POST" });
  if (!res.ok) throw new Error("Could not start demo session.");
  const id = await res.text();
  window.addEventListener("pagehide", () => {
    navigator.sendBeacon(new URL(`demos/session/${id}/end`, api));
  }, { once: true });
  return id;
}

async function uploadImage(file) {
  session ??= startSession().catch(error => {
    session = undefined;
    throw error;
  });
  const res = await fetch(new URL("upload", api), {
    method: "POST",
    headers: { "X-Tint-Session": await session },
    body: file,
  });
  if (res.status === 410) session = undefined;
  if (!res.ok) throw new Error("Upload failed.");
  return (await res.json()).url;
}

const editors = document.querySelectorAll("tint-editor");
for (const editor of editors) {
  editor.onImageUpload = uploadImage;
}

if (editors.length) {
  // A restored document would still refer to the previous page's uploads.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
}
