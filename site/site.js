// Bookmarks from the single-page guide and the old demo tabs.
function followBookmark() {
  const hash = location.hash.slice(1);
  if (!hash) return;
  const path = location.pathname.replace(/\/$/, "");
  const slug = path.split("/").pop();
  const tabs = document.querySelectorAll(".docs-example [role=tab]");
  const alias = hash.replace(`${slug}-`, "").replace(/-tab$/, "");
  if (tabs.length && ["editor", "draft", "rendered", "code", "server"].includes(alias)) {
    const index = { server: 2, code: Math.min(1, tabs.length - 1) }[alias] ?? 0;
    tabs[index]?.click();
    const rendered = document.querySelector("#rendered");
    if (rendered) rendered.open = alias === "rendered";
    (alias === "rendered" ? rendered : tabs[index])?.scrollIntoView();
    return;
  }
  if (document.getElementById(hash)) return;
  if (hash === "main" || hash === "sidebar") {
    document.querySelector(hash === "main" ? "main" : ".sidebar")?.scrollIntoView();
    return;
  }
  if (path.startsWith("/docs/") && hash === "values") {
    location.replace("/docs/content" + location.search);
    return;
  }
  const link = [...document.querySelectorAll(".sidebar a[href]")].find(a =>
    a.pathname.replace(/\/$/, "").endsWith("/" + hash) &&
    a.pathname.startsWith("/docs/") === path.startsWith("/docs/"));
  if (link && !link.ariaCurrent) location.replace(link.pathname + location.search);
}

window.addEventListener("DOMContentLoaded", followBookmark);
window.addEventListener("hashchange", followBookmark);
