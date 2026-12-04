import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const vp = fileURLToPath(new URL("node_modules/vite-plus/bin/vp", root));
const outDir = await mkdtemp(join(tmpdir(), "tint-build-"));
const check = process.argv.includes("--check");

try {
  // Keep the drop-in files at the root for static hosts and the Go site.
  execFileSync(process.execPath, [vp, "pack", "--out-dir", outDir], { cwd: root, stdio: "inherit" });
  for (const name of ["tint-editor.js", "tint-editor.d.ts"]) {
    const built = await readFile(join(outDir, name), "utf8");
    const output = new URL(name, root);
    if (check) {
      const current = await readFile(output, "utf8").catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
      if (current !== built) throw new Error(`${name} is out of date. Run npm run build.`);
    } else {
      await writeFile(output, built);
    }
  }
} finally {
  await rm(outDir, { recursive: true, force: true });
}
