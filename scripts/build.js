import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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
  for (const name of ["README.md", "site/pages/home.html", "site/pages/docs.html"]) {
    const source = await readFile(new URL(name, root), "utf8");
    outputs.set(name, source.replace(/tint-editor@\d+\.\d+\.\d+(?:-[\w.-]+)?\//g, `tint-editor@${version}/`)
      .replace(/(tint-editor(?:\.iife)?\.js)(<\/code><\/a><\/td><td>)~[\d.]+ kB/g,
        (_, file, tags) => `${file}${tags}~${Math.round(gzipSync(outputs.get(file)).length / 1024)} kB`));
  }
  for (const [name, built] of outputs) {
    const output = new URL(name, root);
    if (check) {
      const current = await readFile(output, "utf8").catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
      if (current !== built) throw new Error(`${name} is out of date. Run npm run build.`);
    } else if (await readFile(output, "utf8").catch(error => {
      if (error.code !== "ENOENT") throw error;
    }) !== built) {
      await writeFile(output, built);
    }
  }
} finally {
  await rm(outDir, { recursive: true, force: true });
}
