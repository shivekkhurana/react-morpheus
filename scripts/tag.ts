import { spawnSync } from "node:child_process";
import packageJson from "../package.json";

const tag = `v${packageJson.version}`;

const gitRepo = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], {
  encoding: "utf8",
  stdio: "pipe",
});

if (gitRepo.status !== 0) {
  console.error("Cannot create a tag because this directory is not a git repo.");
  process.exit(1);
}

const gitHead = spawnSync("git", ["rev-parse", "--verify", "HEAD"], {
  encoding: "utf8",
  stdio: "pipe",
});

if (gitHead.status !== 0) {
  console.error("Cannot create a tag before the repo has at least one commit.");
  process.exit(1);
}

const existingTag = spawnSync("git", ["rev-parse", "--verify", tag], {
  encoding: "utf8",
  stdio: "pipe",
});

if (existingTag.status === 0) {
  console.error(`Tag ${tag} already exists.`);
  process.exit(1);
}

const result = spawnSync("git", ["tag", "-a", tag, "-m", tag], {
  encoding: "utf8",
  stdio: "inherit",
});

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

console.log(`Created ${tag}.`);
