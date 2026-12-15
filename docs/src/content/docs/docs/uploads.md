---
title: Image uploads
sidebar:
  order: 6
---

<span id="inline"></span>**By default, Tint embeds local images as base64 data URLs.** When you pick, paste or drop a file, Tint stores the image directly in the Markdown, like `![Map](data:image/png;base64,…)`. Tint doesn’t upload the file. If you enter an image URL, Tint uses it as is.

## Upload files instead<span id="uploads"></span>

The [live demos](/demos/htmx) use `onImageUpload` to upload each file and insert a short URL like `![Map](/uploads/map.png)`. Open **Rendered** to see the image.

Each demo page has its own session. Refreshing or leaving the page clears your draft and uploads. The server keeps images in memory for up to an hour. Use PNG, JPEG, GIF or WebP files up to 8 MB.

```js
const editor =
  document.querySelector("tint-editor");

editor.onImageUpload = async (file) => {
  const res = await fetch("/uploads", {
    method: "POST",
    body: file,
  });
  if (!res.ok) {
    throw new Error("Upload failed.");
  }
  return (await res.json()).url;
};
```

Use your own endpoint or storage SDK. Return a relative or HTTP(S) URL as a string, a `URL` object or a promise for either.

You can also use `editor.setup({ onImageUpload })`. The original `imageUpload` property is an alias. Set `editor.onImageUpload = null` to restore the base64 default.

## Image plugin<span id="plugin"></span>

Use `plugins="-image"` to disable image insertion, including paste and drop. For your own picker, pass a `File` to the active [plugin](/docs/plugins).

```js
const image = editor.getPlugin("image");
await image?.insertImageFile(file);
```

`image.setUpload(handler)` overrides `editor.onImageUpload` for this activation. Use `image.getUpload()` to read the handler or `image.unsetUpload()` to restore the editor setting.

## Upload errors<span id="errors"></span>

If the handler throws, rejects or returns an invalid URL, Tint fires `imageuploaderror` with the error in `event.detail`. The draft stays intact.

Paste or drop one image at a time. The status bar shows progress and errors. Tint skips insertion if the text or selection changes during the upload.
