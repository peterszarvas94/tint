import { execFileSync } from "node:child_process";

const version = process.argv[2];
if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
  throw new Error("Usage: npm run release:prepare -- <major.minor.patch>");
}
const latest = execFileSync("npm", ["view", "tint-editor", "version", "--prefer-online"], { encoding: "utf8" }).trim();
if (version.localeCompare(latest, "en", { numeric: true }) <= 0) {
  throw new Error(`Use a version greater than the published ${latest}.`);
}
for (const args of [
  ["version", version, "--no-git-tag-version", "--allow-same-version"],
  ["run", "build"], ["run", "check"],
]) execFileSync("npm", args, { stdio: "inherit" });
