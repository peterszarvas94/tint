let session;

async function startSession() {
  const res = await fetch("/api/demos/session", { method: "POST" });
  if (!res.ok) throw new Error("Could not start demo session.");
  const id = await res.text();
  window.addEventListener("pagehide", () => {
    navigator.sendBeacon(`/api/demos/session/${id}/end`);
  }, { once: true });
  return id;
}

async function uploadImage(file) {
  session ??= startSession().catch(error => {
    session = undefined;
    throw error;
  });
  const res = await fetch("/api/upload", {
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
