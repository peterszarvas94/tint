async function uploadImage(file) {
  const res = await fetch("/api/upload", {
    method: "POST",
    body: file,
  });
  if (!res.ok) {
    throw new Error("Upload failed.");
  }
  return (await res.json()).url;
}

const editors =
  document.querySelectorAll("tint-editor");
for (const editor of editors) {
  editor.onImageUpload = uploadImage;
}
