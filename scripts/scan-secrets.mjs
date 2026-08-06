#!/usr/bin/env node
/**
 * Local secret scanner. Two surfaces, because two different things have gone
 * wrong in this repo:
 *
 *   1. Tracked files — `.env.example` once held the real SINGLESTORE_USER and
 *      SINGLESTORE_DB_NAME (commit fa145ad, removed in bb7dd84). Those values
 *      are in git history permanently. This check is what would have caught it.
 *   2. Build output — a secret inlined into a client bundle ships to every
 *      visitor. Netlify's scanner catches this, but only after a push, and a
 *      failed deploy is a slow way to learn.
 *
 * Values are never printed. A hit reports the key name and where it was seen.
 *
 * Node rather than bash: this is a Windows machine, the project already
 * requires Node, and the omit list has to be parsed out of netlify.toml so the
 * local scan and the deploy scan cannot drift apart.
 *
 * Run directly, or let .githooks/pre-push run it.
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { execSync } from "node:child_process";

const ROOT = execSync("git rev-parse --show-toplevel", { encoding: "utf8" }).trim();

/** Values shorter than this are ports, flags and version numbers — all noise. */
const MIN_SECRET_LENGTH = 12;

/** Directories with nothing to scan, or too large to be worth walking. */
const SKIP_DIRS = new Set(["node_modules", ".git", ".netlify", "drizzle"]);

function parseEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*"?([^"\r\n]*)"?\s*$/.exec(line);
    if (match?.[1] && match[2]) out[match[1]] = match[2];
  }
  return out;
}

/**
 * The keys netlify.toml declares as public-by-design. Read from the toml rather
 * than duplicated here: if someone adds a key to the deploy-time omit list, the
 * local scan must stop flagging it too, or this script becomes the thing people
 * learn to ignore.
 */
function omittedKeys() {
  const toml = existsSync(join(ROOT, "netlify.toml"))
    ? readFileSync(join(ROOT, "netlify.toml"), "utf8")
    : "";
  const match = /SECRETS_SCAN_OMIT_KEYS\s*=\s*"([^"]*)"/.exec(toml);
  return new Set(match?.[1]?.split(",").map((k) => k.trim()).filter(Boolean) ?? []);
}

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    let stat;
    try {
      stat = statSync(full);
    } catch {
      continue; // Vanished mid-walk, or a broken link. Nothing to scan.
    }
    if (stat.isDirectory()) walk(full, files);
    else if (stat.size < 8_000_000) files.push(full);
  }
  return files;
}

function trackedPaths() {
  return execSync("git ls-files", { cwd: ROOT, encoding: "utf8" })
    .split(/\r?\n/)
    .filter(Boolean);
}

function trackedFiles(paths) {
  return paths
    // Build output is scanned separately; without this a tracked .next/ would
    // report every hit twice.
    .filter((f) => !f.startsWith(".next/"))
    .map((f) => join(ROOT, f))
    .filter((f) => existsSync(f));
}

function scan(files, secrets, surface, findings) {
  for (const file of files) {
    let content;
    try {
      content = readFileSync(file, "latin1"); // Byte-ish read; never decode-fails.
    } catch {
      continue;
    }
    for (const [key, value] of secrets) {
      if (!content.includes(value)) continue;
      const finding = { key, surface, file: relative(ROOT, file) };
      const seen = `${finding.key}\0${finding.file}`;
      if (!findings.some((f) => `${f.key}\0${f.file}` === seen)) findings.push(finding);
    }
  }
}

const env = parseEnvFile(join(ROOT, ".env"));
const omit = omittedKeys();

const secrets = Object.entries(env).filter(
  ([key, value]) => !omit.has(key) && value.length >= MIN_SECRET_LENGTH,
);

if (secrets.length === 0) {
  console.log("scan-secrets: no scannable values in .env — nothing to check.");
  process.exit(0);
}

console.log(
  `scan-secrets: checking ${secrets.length} value(s) ` +
    `(${omit.size} key(s) omitted per netlify.toml)`,
);

const findings = [];
const tracked = trackedPaths();

// The one failure that needs no value matching at all. If .env is tracked, every
// secret in it is already in history and the rest of this scan is a footnote.
if (tracked.includes(".env")) {
  console.error("\nscan-secrets: .env IS TRACKED BY GIT. Every value in it is committed.");
  console.error("Untrack it (`git rm --cached .env`), then rotate all of it.\n");
  process.exit(1);
}

scan(trackedFiles(tracked), secrets, "tracked in git", findings);

const buildDir = join(ROOT, ".next");
if (existsSync(buildDir)) {
  scan(walk(buildDir), secrets, "build output", findings);
} else {
  console.log("scan-secrets: no .next/ — run a build to scan output as well.");
}

if (findings.length === 0) {
  console.log("scan-secrets: clean.");
  process.exit(0);
}

console.error("\nscan-secrets: SECRET VALUES FOUND\n");
for (const { key, surface, file } of findings) {
  console.error(`  ${key} — ${surface} — ${file}`);
}
console.error(
  "\nA value from .env appears above. If it is public by design, add the key to" +
    "\nSECRETS_SCAN_OMIT_KEYS in netlify.toml. Otherwise remove it and rotate it —" +
    "\nonce pushed, git history keeps it forever.\n",
);
process.exit(1);
