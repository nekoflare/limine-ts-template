// Part of `npm install`: package.json's gitDependencies, which are not on npm,
// into kernel/deps/.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import manifest from "../package.json" with { type: "json" };
import { ROOT } from "./run.ts";

// In a Git hook these name another repository.
const { GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE, ...env } = process.env;

for (const [name, source] of Object.entries(manifest.gitDependencies)) {
    const [url = "", commit = ""] = source.split("#");
    const directory = path.join(ROOT, "kernel/deps", name);
    const git = (...args: string[]) => execFileSync("git", ["-C", directory, ...args], { env, encoding: "utf8" }).trim();

    if (!existsSync(path.join(directory, ".git"))) {
        execFileSync("git", ["init", "-q", directory], { env });
    } else if (git("rev-parse", "--revs-only", "HEAD") === commit) {
        continue;
    }
    console.log(`${name} ${commit.slice(0, 7)}`);
    git("fetch", "-q", "--depth", "1", url, commit);
    git("checkout", "-q", "--detach", commit);
}
