import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Compile outside this workspace so package self-resolution, hoisted dependencies
// and the source tsconfig cannot mask missing declarations in the published files.
const dir = await mkdtemp(join(tmpdir(), "tint-consumer-"));
try {
  const [pkg] = JSON.parse(execFileSync("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", dir]));
  const installed = join(dir, "node_modules/tint-editor");
  await mkdir(installed, { recursive: true });
  execFileSync("tar", ["-xzf", join(dir, pkg.filename), "-C", installed, "--strip-components=1"]);
  await copyFile("tests/consumer.mts", join(dir, "consumer.mts"));
  for (const [module, resolution] of [["nodenext", "nodenext"], ["esnext", "bundler"]]) {
    execFileSync(process.execPath, [resolve("node_modules/typescript/bin/tsc"), "--noEmit",
      "--strict", "--exactOptionalPropertyTypes", "--target", "es2022", "--module", module,
      "--moduleResolution", resolution, "consumer.mts"], { cwd: dir, stdio: "inherit" });
    console.log(`Checked ${pkg.filename} (${resolution})`);
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
