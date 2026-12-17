import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const read = (...args) => execFileSync(args[0], args.slice(1), { encoding: "utf8" }).trim();
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const check = process.argv[2] === "--check";
const base = process.env.BASE_SHA || "origin/master";
const previous = JSON.parse(read("git", "show", `${base}:package.json`));
const latest = read("npm", "view", previous.name, "version", "--prefer-online");
if (pkg.name !== previous.name || previous.version !== latest) {
  throw new Error(`Expected ${previous.name}@${previous.version} on npm, found ${latest}. Refresh master or finish the previous release.`);
}
const [major, minor, patch] = latest.split(".").map(Number);
const next = `${major}.${minor}.${patch + 1}`;
const version = check ? pkg.version : process.argv[2] || next;
if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version) ||
    version.localeCompare(latest, "en", { numeric: true }) <= 0) {
  throw new Error(`Every merge needs a version newer than ${latest}. Run npm run release:prepare for ${next}.`);
}
if (check) process.exit(0);
for (const args of [
  ["version", version, "--no-git-tag-version", "--allow-same-version"],
  ["run", "build"], ["run", "check"],
  ...(pkg.scripts.test ? [["test"]] : []),
]) execFileSync("npm", args, { stdio: "inherit" });
