/** Center a fixed, top-layer panel over the visible part of its editor frame. */
export function positionEditorPopup(panel: HTMLElement, frame: Element, gutter: number) {
  const win = frame.ownerDocument.defaultView;
  if (!win) return;
  const rect = frame.getBoundingClientRect();
  const viewport = win.visualViewport;
  const x = viewport?.offsetLeft ?? 0;
  const y = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? win.innerWidth;
  const height = viewport?.height ?? win.innerHeight;
  let left = Math.max(x, rect.left);
  let right = Math.min(x + width, rect.right);
  let top = Math.max(y, rect.top);
  let bottom = Math.min(y + height, rect.bottom);
  if (!frame.matches(":modal")) {
    let node: Element = frame;
    while (true) {
      const root = node.getRootNode();
      const parent: Element | null =
        node.assignedSlot ?? node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
      if (!parent) break;
      const style = win.getComputedStyle(parent);
      if (style.overflowX !== "visible" || style.overflowY !== "visible") {
        const bounds = parent.getBoundingClientRect();
        if (style.overflowX !== "visible") {
          left = Math.max(left, bounds.left + parent.clientLeft);
          right = Math.min(right, bounds.left + parent.clientLeft + parent.clientWidth);
        }
        if (style.overflowY !== "visible") {
          top = Math.max(top, bounds.top + parent.clientTop);
          bottom = Math.min(bottom, bounds.top + parent.clientTop + parent.clientHeight);
        }
      }
      if (parent.matches(":modal, :popover-open")) break;
      node = parent;
    }
  }
  // A short inline editor may be smaller than its dialog. Let the panel extend
  // above and below it, but never past the visible viewport.
  const availableWidth = right > left ? right - left : width;
  panel.style.maxWidth = `${Math.max(0, availableWidth - 2 * gutter)}px`;
  panel.style.maxHeight = `${Math.max(0, height - 2 * gutter)}px`;
  const centerX = right > left ? (left + right) / 2 : x + width / 2;
  const centerY = bottom > top ? (top + bottom) / 2 : y + height / 2;
  const { offsetWidth, offsetHeight } = panel;
  panel.style.left = `${Math.max(x + gutter, Math.min(centerX - offsetWidth / 2, x + width - offsetWidth - gutter))}px`;
  panel.style.top = `${Math.max(y + gutter, Math.min(centerY - offsetHeight / 2, y + height - offsetHeight - gutter))}px`;
}
