import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

type Bump = "patch" | "minor" | "major";

const bump = process.argv[2] as Bump | undefined;

if (bump !== "patch" && bump !== "minor" && bump !== "major") {
  console.error("Usage: bun run scripts/release.ts <patch|minor|major>");
  process.exit(1);
}

function run(command: string, args: string[]) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    stdio: "inherit",
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function output(command: string, args: string[]) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    stdio: "pipe",
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  return result.stdout.trim();
}

function packageVersion() {
  const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
    version: string;
  };

  return packageJson.version;
}

const branch = output("git", ["rev-parse", "--abbrev-ref", "HEAD"]);
if (branch !== "master") {
  console.error(`Release must run from master, not ${branch}.`);
  process.exit(1);
}

const status = output("git", ["status", "--porcelain"]);
if (status.length > 0) {
  console.error("Release requires a clean working tree.");
  process.exit(1);
}

run("bun", ["run", "check"]);
run("bun", ["run", "build"]);
run("bun", ["pm", "version", bump, "--message", "Release v%s"]);

const version = packageVersion();
const tag = `v${version}`;

run("git", ["push", "origin", "master"]);
run("git", ["push", "origin", tag]);
run("gh", ["release", "create", tag, "--title", tag, "--generate-notes", "--verify-tag"]);
run("bun", ["run", "scripts/publish.ts"]);

console.log(`Released ${tag} to GitHub Releases and npm.`);
