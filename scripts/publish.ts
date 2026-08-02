import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

function loadDotEnv() {
  if (!existsSync(".env")) {
    return {};
  }

  const env: Record<string, string> = {};
  const lines = readFileSync(".env", "utf8").split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }

    const separator = trimmed.indexOf("=");
    if (separator === -1) {
      continue;
    }

    const key = trimmed.slice(0, separator).trim();
    const rawValue = trimmed.slice(separator + 1).trim();
    const value = rawValue.replace(/^(['"])(.*)\1$/, "$2");

    env[key] = value;
  }

  return env;
}

function npmAccessToken() {
  const env = { ...loadDotEnv(), ...process.env };
  const token =
    env.NPM_ACCESS_TOKEN ?? env.NPM_TOKEN ?? env.NODE_AUTH_TOKEN ?? "";
  const placeholder = "put-your-npm-access-token-here";

  if (token.length === 0 || token === placeholder) {
    console.error("Set NPM_ACCESS_TOKEN in .env before publishing to npm.");
    process.exit(1);
  }

  return token;
}

function run(command: string, args: string[], env: NodeJS.ProcessEnv) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    env: { ...process.env, ...env },
    stdio: "inherit",
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const tempDirectory = mkdtempSync(join(tmpdir(), "react-morpheus-npm-"));
const userConfig = join(tempDirectory, ".npmrc");

try {
  writeFileSync(
    userConfig,
    [
      "registry=https://registry.npmjs.org/",
      "//registry.npmjs.org/:_authToken=${NODE_AUTH_TOKEN}",
      "",
    ].join("\n"),
    { mode: 0o600 },
  );

  run("npm", ["publish", "--access", "public", "--userconfig", userConfig], {
    NODE_AUTH_TOKEN: npmAccessToken(),
  });
} finally {
  rmSync(tempDirectory, { force: true, recursive: true });
}
