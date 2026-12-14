// Textarea contents have no DOM ranges. Mirror the native line wrapping to
// measure a selection or paint search results without changing the source.
export function textLayout(surface: HTMLTextAreaElement) {
  const layer = surface.ownerDocument.createElement("div");
  layer.className = "text-layout";
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  surface.before(layer);
  function scroll() { layer.scrollTo(surface.scrollLeft, surface.scrollTop); }
  function sync() {
    const style = getComputedStyle(surface);
    // The computed font shorthand is empty when ligatures are disabled.
    for (const key of ["fontFamily", "fontSize", "fontWeight", "fontStyle", "fontStretch",
      "fontVariantLigatures", "fontFeatureSettings", "fontVariationSettings", "lineHeight", "letterSpacing", "wordSpacing",
      "padding", "tabSize", "direction", "whiteSpace", "overflowWrap", "textAlign", "textIndent"] as const) {
      layer.style[key] = style[key];
    }
    Object.assign(layer.style, {
      left: `${surface.offsetLeft + surface.clientLeft}px`, top: `${surface.offsetTop + surface.clientTop}px`,
      width: `${surface.clientWidth}px`, height: `${surface.clientHeight}px`,
    });
    scroll();
  }
  return { layer, sync, scroll };
}

export function selectionRect(surface: HTMLTextAreaElement) {
  const { layer, sync } = textLayout(surface);
  try {
    layer.textContent = surface.value + "\u200b";
    sync();
    const range = surface.ownerDocument.createRange();
    range.setStart(layer.firstChild!, surface.selectionStart);
    range.setEnd(layer.firstChild!, surface.selectionEnd);
    const bounds = surface.getBoundingClientRect();
    return [...range.getClientRects()].find(rect => rect.bottom > bounds.top && rect.top < bounds.bottom);
  } finally {
    layer.remove();
  }
}
