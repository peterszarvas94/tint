import { execFileSync } from "node:child_process";
import { glob, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { reference } from "./reference.js";

const root = new URL("../", import.meta.url);
const vp = fileURLToPath(new URL("node_modules/vite-plus/bin/vp", root));
const outDir = await mkdtemp(join(tmpdir(), "tint-build-"));
const check = process.argv.includes("--check");

try {
  // Keep the drop-in files at the root for static hosts and the Go site.
  execFileSync(process.execPath, [vp, "pack", "--out-dir", outDir], { cwd: root, stdio: "inherit" });
  const outputs = new Map();
  for (const name of ["tint-editor.js", "tint-editor.iife.js", "tint-editor.d.ts"]) {
    const built = await readFile(join(outDir, name), "utf8");
    outputs.set(name, built);
  }
  outputs.set("site/api.json", JSON.stringify(reference(), null, 2) + "\n");
  const { version } = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
  const lock = JSON.parse(await readFile(new URL("package-lock.json", root), "utf8"));
  if (lock.version !== version || lock.packages[""].version !== version) {
    throw new Error(`package-lock.json must match tint-editor@${version}. Run npm install --package-lock-only.`);
  }
  // Include new guides and demos without maintaining a list of pages.
  const snippets = ["README.md", "docs/src/**/*.{astro,md,mdx,html}"];
  for await (const name of glob(snippets, { cwd: root })) {
    const source = await readFile(new URL(name, root), "utf8");
    outputs.set(name, source
      .replace(/(https:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/tint-editor)(?:@[^/\s"]+)?\//g, `$1@${version}/`)
      .replace(/\]\(\/(tint-editor(?:\.iife)?\.js)\) \| ~[\d.]+ kB/g,
        (_, file) => `](/${file}) | ~${Math.round(gzipSync(outputs.get(file)).length / 1024)} kB`));
  }
  for (const [name, built] of outputs) {
    const output = new URL(name, root);
    const current = await readFile(output, "utf8").catch(error => {
      if (error.code !== "ENOENT") throw error;
    });
    if (current === built) continue;
    if (check) throw new Error(`${name} is out of date. Run npm run build.`);
    await writeFile(output, built);
  }
} finally {
  await rm(outDir, { recursive: true, force: true });
}
