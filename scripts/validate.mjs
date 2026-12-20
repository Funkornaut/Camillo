#!/usr/bin/env node
// Validates the Camillo marketplace and plugin files. No dependencies.
//
// Usage: node scripts/validate.mjs [repo-root]
//
// Prints one line per problem ("<path>: <message>") and exits 1 if any are
// found; prints a short OK line and exits 0 otherwise.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(
  process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
);
const MARKETPLACE = ".claude-plugin/marketplace.json";
const PLUGINS_DIR = "plugins";

const problems = [];
const problem = (file, msg) => problems.push(`${rel(file)}: ${msg}`);
const rel = (p) => path.relative(ROOT, path.resolve(ROOT, p)).split(path.sep).join("/") || ".";

const isFile = (p) => fs.statSync(p, { throwIfNoEntry: false })?.isFile() ?? false;
const isDir = (p) => fs.statSync(p, { throwIfNoEntry: false })?.isDirectory() ?? false;
const listDir = (p) => (isDir(p) ? fs.readdirSync(p, { withFileTypes: true }) : []);

function readJson(file) {
  if (!isFile(file)) {
    problem(file, "file not found");
    return undefined;
  }
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    problem(file, `invalid JSON: ${err.message}`);
    return undefined;
  }
}

// ---------------------------------------------------------------------------
// Frontmatter: minimal YAML subset — top-level `key: value` pairs, quoted
// scalars, and block scalars (`>`, `|`, with optional chomping indicators).
// Anything else (lists, nested maps) is recorded as a non-string value.
// ---------------------------------------------------------------------------
function parseFrontmatter(text) {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  if (lines[0].trim() !== "---") return { error: "missing frontmatter (file must start with ---)" };
  const close = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (close === -1) return { error: "unterminated frontmatter (no closing ---)" };

  const body = lines.slice(1, close);
  const data = {};
  for (let i = 0; i < body.length; i++) {
    const m = /^([A-Za-z0-9_-]+):(?:\s+(.*))?$/.exec(body[i]);
    if (!m) continue;
    const key = m[1];
    const raw = (m[2] ?? "").trim();
    // Collect indented continuation lines (block scalars, lists, nested maps).
    const cont = [];
    while (i + 1 < body.length && (/^\s+\S/.test(body[i + 1]) || body[i + 1].trim() === "")) {
      cont.push(body[++i]);
    }
    while (cont.length && cont[cont.length - 1].trim() === "") cont.pop();

    const quoted = /^(["'])(.*?)\1\s*(?:#.*)?$/.exec(raw);
    // A YAML comment starts at "#" at the beginning or after whitespace.
    const value = quoted ? raw : stripComment(raw);
    if (/^[>|][+-]?\d?$/.test(value)) {
      // Block scalar: content is literal (a "#" inside it is text, not a comment).
      const joiner = value.startsWith(">") ? " " : "\n";
      data[key] = cont.map((l) => l.trim()).join(joiner).trim();
    } else if (quoted) {
      data[key] = quoted[2];
    } else {
      // Comment-only continuation lines end/are ignored in a plain scalar.
      const plainCont = cont.map((l) => stripComment(l.trim())).filter((l) => l !== "");
      if (value === "" && plainCont.length) {
        data[key] = /^-(\s|$)|^[A-Za-z0-9_-]+:(\s|$)/.test(plainCont[0])
          ? { nonScalar: true }
          : plainCont.join(" ");
      } else if (value.startsWith("[") || value.startsWith("{")) {
        data[key] = { nonScalar: true };
      } else {
        data[key] = [value, ...plainCont].join(" ").trim();
      }
    }
  }
  return { data };
}

function stripComment(s) {
  return s.replace(/(^|\s)#.*$/, "").trim();
}

function checkFrontmatter(file) {
  const { data, error } = parseFrontmatter(fs.readFileSync(file, "utf8"));
  if (error) return problem(file, error);
  for (const key of ["name", "description"]) {
    if (!(key in data)) problem(file, `frontmatter missing "${key}"`);
    else if (typeof data[key] !== "string") problem(file, `frontmatter "${key}" must be a string`);
    else if (data[key] === "") problem(file, `frontmatter "${key}" is empty`);
  }
}

// ---------------------------------------------------------------------------
// Path references
// ---------------------------------------------------------------------------
const PLUGIN_ROOT_PREFIX = /\$\{?CLAUDE_PLUGIN_ROOT\}?\//;

// True if `target` (lexically, and after resolving symlinks if it exists) is
// inside `base`. Keeps manifests from pointing the validator outside the repo.
function isInside(base, target) {
  const inside = (b, t) => {
    const r = path.relative(b, t);
    return r === "" || (!r.startsWith("..") && !path.isAbsolute(r));
  };
  if (!inside(path.resolve(base), path.resolve(target))) return false;
  try {
    return inside(fs.realpathSync(base), fs.realpathSync(target));
  } catch {
    return true; // target does not exist; the lexical check is enough
  }
}

// Resolve `p` against `base` and report it if it escapes `base` or is missing.
// Returns the resolved path, or undefined if it was reported.
function checkRef(p, base, sourceFile, where) {
  const target = path.resolve(base, p);
  if (!isInside(base, target)) {
    problem(sourceFile, `${where} references ${p}, which is outside ${rel(base)}`);
    return undefined;
  }
  if (!fs.existsSync(target)) {
    problem(sourceFile, `${where} references missing file ${rel(target)}`);
    return undefined;
  }
  return target;
}

// The path a single argument refers to, if it is a file reference we can check:
// a ${CLAUDE_PLUGIN_ROOT}/... path (possibly after "--opt=") or a ./ or ../ path.
function refInArg(arg) {
  const m = PLUGIN_ROOT_PREFIX.exec(arg);
  if (m) return arg.slice(m.index + m[0].length);
  const opt = /^(?:--?[A-Za-z0-9_-]+=)?(\.\.?\/.*)$/.exec(arg);
  return opt ? opt[1] : undefined;
}

// Split a shell command into words: handles '...', "...", backslash escapes,
// and treats ; | & ( ) < > as word separators. Good enough to find paths;
// not a full shell parser.
function shellWords(cmd) {
  const words = [];
  let cur = null;
  let quote = null;
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (c === "\\" && quote === '"' && i + 1 < cmd.length) cur += cmd[++i];
      else cur += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      cur ??= "";
    } else if (c === "\\" && i + 1 < cmd.length) {
      cur = (cur ?? "") + cmd[++i];
    } else if (/[\s;|&()<>]/.test(c)) {
      if (cur !== null) words.push(cur);
      cur = null;
    } else {
      cur = (cur ?? "") + c;
    }
  }
  if (cur !== null) words.push(cur);
  return words;
}

function checkArgs(args, pluginDir, sourceFile, where) {
  for (const arg of args) {
    if (typeof arg !== "string") continue;
    const ref = refInArg(arg);
    if (ref) checkRef(ref, pluginDir, sourceFile, where);
  }
}

// A manifest path field may be a string or array of strings, relative to the plugin root.
function manifestPaths(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.filter((v) => typeof v === "string");
  return [];
}

function checkManifestPath(p, pluginDir, manifestFile, field) {
  return checkRef(p.replace(/^\$\{?CLAUDE_PLUGIN_ROOT\}?\/?/, "./"), pluginDir, manifestFile, `"${field}"`);
}

// ---------------------------------------------------------------------------
// Hooks and MCP configs
// ---------------------------------------------------------------------------
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function checkHooksConfig(config, pluginDir, file) {
  const hooks = config?.hooks;
  if (!isObject(hooks)) {
    return problem(file, 'hooks config must have a top-level "hooks" object');
  }
  for (const [event, groups] of Object.entries(hooks)) {
    if (!Array.isArray(groups)) {
      problem(file, `hooks.${event} must be an array`);
      continue;
    }
    groups.forEach((group, gi) => {
      const where = `hooks.${event}[${gi}]`;
      if (!isObject(group)) return problem(file, `${where} must be an object`);
      if (!Array.isArray(group.hooks)) return problem(file, `${where}.hooks must be an array`);
      group.hooks.forEach((hook, hi) => {
        const w = `${where}.hooks[${hi}]`;
        if (!isObject(hook)) return problem(file, `${w} must be an object`);
        if (hook.type !== "command") return;
        if (typeof hook.command !== "string") return problem(file, `${w}.command must be a string`);
        checkArgs(shellWords(hook.command), pluginDir, file, `${w}.command`);
      });
    });
  }
}

function checkMcpConfig(config, pluginDir, file) {
  const servers = config?.mcpServers;
  if (!isObject(servers)) {
    return problem(file, 'MCP config must have a top-level "mcpServers" object');
  }
  checkMcpServers(servers, pluginDir, file, "mcpServers");
}

function checkMcpServers(servers, pluginDir, file, where) {
  for (const [name, server] of Object.entries(servers)) {
    const w = `${where}.${name}`;
    if (!isObject(server)) {
      problem(file, `${w} must be an object`);
      continue;
    }
    const { command, args, cwd } = server;
    // MCP command/args/cwd are exec'd directly (no shell), so each string is one path.
    if (command !== undefined && typeof command !== "string") problem(file, `${w}.command must be a string`);
    if (args !== undefined && !Array.isArray(args)) problem(file, `${w}.args must be an array`);
    if (cwd !== undefined && typeof cwd !== "string") problem(file, `${w}.cwd must be a string`);
    checkArgs([command, cwd], pluginDir, file, w);
    if (Array.isArray(args)) checkArgs(args, pluginDir, file, `${w}.args`);
  }
}

// ---------------------------------------------------------------------------
// Plugin
// ---------------------------------------------------------------------------
const MD_COMPONENTS = ["agents", "commands"];

function checkPlugin(pluginDir) {
  const manifestFile = path.join(pluginDir, ".claude-plugin/plugin.json");
  let manifest = readJson(manifestFile);
  // If the manifest is unusable, keep going with the defaults so the plugin's
  // other files are still checked; only the "never loaded" checks are skipped,
  // since they depend on what the manifest references.
  const manifestOk = isObject(manifest);
  if (manifest !== undefined && !manifestOk) problem(manifestFile, "manifest must be a JSON object");
  if (!manifestOk) manifest = {};
  else if (typeof manifest.name !== "string" || !manifest.name) problem(manifestFile, 'missing "name"');

  // Default component dirs plus any extra paths declared in the manifest.
  const agentPaths = [path.join(pluginDir, "agents")];
  const commandPaths = [path.join(pluginDir, "commands")];
  const skillDirs = [path.join(pluginDir, "skills")];
  const extra = { agents: agentPaths, commands: commandPaths, skills: skillDirs };
  for (const field of ["agents", "commands", "skills", "outputStyles"]) {
    for (const p of manifestPaths(manifest[field])) {
      const target = checkManifestPath(p, pluginDir, manifestFile, field);
      if (target && extra[field]) extra[field].push(target);
    }
  }

  // Agents and commands: every .md file (recursively for directories).
  const mdFiles = new Set();
  for (const p of [...agentPaths, ...commandPaths]) {
    if (isFile(p) && p.endsWith(".md")) mdFiles.add(p);
    else for (const f of walkMd(p)) mdFiles.add(f);
  }

  // Skills: each subdirectory must contain SKILL.md.
  for (const dir of skillDirs) {
    if (isFile(path.join(dir, "SKILL.md"))) {
      mdFiles.add(path.join(dir, "SKILL.md"));
      continue;
    }
    for (const entry of listDir(dir)) {
      if (!entry.isDirectory()) continue;
      const skillFile = path.join(dir, entry.name, "SKILL.md");
      if (isFile(skillFile)) mdFiles.add(skillFile);
      else problem(path.join(dir, entry.name), "skill directory has no SKILL.md");
    }
  }
  [...mdFiles].sort().forEach(checkFrontmatter);

  // Hooks: default hooks/hooks.json, plus manifest "hooks" (path(s) or inline object).
  const hookFiles = new Set();
  if (isFile(path.join(pluginDir, "hooks/hooks.json"))) hookFiles.add(path.join(pluginDir, "hooks/hooks.json"));
  if (isObject(manifest.hooks)) {
    checkHooksConfig(manifest.hooks, pluginDir, manifestFile);
  }
  for (const p of manifestPaths(manifest.hooks)) {
    const target = checkManifestPath(p, pluginDir, manifestFile, "hooks");
    if (target && isFile(target)) hookFiles.add(target);
  }
  for (const f of hookFiles) {
    const cfg = readJson(f);
    if (cfg !== undefined) checkHooksConfig(cfg, pluginDir, f);
  }
  // Hook configs that nothing loads.
  if (manifestOk) for (const entry of listDir(path.join(pluginDir, "hooks"))) {
    const f = path.join(pluginDir, "hooks", entry.name);
    if (entry.isFile() && entry.name.endsWith(".json") && !hookFiles.has(f)) {
      problem(f, 'hooks file is not hooks/hooks.json and not referenced from plugin.json "hooks", so it is never loaded');
    }
  }

  // MCP: default .mcp.json, plus manifest "mcpServers" (path(s) or inline object).
  const mcpFiles = new Set();
  if (isFile(path.join(pluginDir, ".mcp.json"))) mcpFiles.add(path.join(pluginDir, ".mcp.json"));
  if (isObject(manifest.mcpServers)) {
    checkMcpServers(manifest.mcpServers, pluginDir, manifestFile, "mcpServers");
  }
  for (const p of manifestPaths(manifest.mcpServers)) {
    const target = checkManifestPath(p, pluginDir, manifestFile, "mcpServers");
    if (target && isFile(target)) mcpFiles.add(target);
  }
  for (const f of mcpFiles) {
    const cfg = readJson(f);
    if (cfg !== undefined) checkMcpConfig(cfg, pluginDir, f);
  }
  // MCP configs that nothing loads (any *.mcp.json / mcp-servers/*.json in the plugin).
  if (manifestOk) for (const f of findMcpLikeFiles(pluginDir)) {
    if (!mcpFiles.has(f)) {
      problem(f, 'MCP config is not .mcp.json and not referenced from plugin.json "mcpServers", so it is never loaded');
      const cfg = readJson(f);
      if (isObject(cfg)) {
        if (!isObject(cfg.mcpServers)) problem(f, 'MCP config must have a top-level "mcpServers" object');
        const key = isObject(cfg.mcpServers) ? "mcpServers" : "servers";
        if (isObject(cfg[key])) checkMcpServers(cfg[key], pluginDir, f, key);
      }
    }
  }

  return manifestOk ? manifest : undefined;
}

function* walkMd(dir) {
  for (const entry of listDir(dir)) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walkMd(p);
    else if (entry.isFile() && entry.name.endsWith(".md")) yield p;
  }
}

function findMcpLikeFiles(pluginDir) {
  const out = [];
  const visit = (dir) => {
    for (const entry of listDir(dir)) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(p);
      else if (
        entry.isFile() &&
        p !== path.join(pluginDir, ".mcp.json") &&
        (entry.name.endsWith(".mcp.json") || (path.basename(dir) === "mcp-servers" && entry.name.endsWith(".json")))
      ) {
        out.push(p);
      }
    }
  };
  visit(pluginDir);
  return out;
}

// ---------------------------------------------------------------------------
// Marketplace
// ---------------------------------------------------------------------------
function main() {
  const marketplaceFile = path.join(ROOT, MARKETPLACE);
  const marketplace = readJson(marketplaceFile);
  const entries = Array.isArray(marketplace?.plugins) ? marketplace.plugins : [];
  if (marketplace !== undefined && !Array.isArray(marketplace?.plugins)) {
    problem(marketplaceFile, 'missing "plugins" array');
  }

  // Root MCP config, if present, must parse and its file references must exist
  // (relative to the repo root).
  const rootMcp = path.join(ROOT, ".mcp.json");
  if (isFile(rootMcp)) {
    const cfg = readJson(rootMcp);
    if (cfg !== undefined) checkMcpConfig(cfg, ROOT, rootMcp);
  }

  const pluginsRoot = path.join(ROOT, PLUGINS_DIR);
  const pluginFolders = listDir(pluginsRoot)
    .filter((e) => e.isDirectory())
    .map((e) => path.join(pluginsRoot, e.name))
    .sort();

  const listed = new Map(); // resolved dir -> marketplace entry
  const seenNames = new Set();
  entries.forEach((entry, i) => {
    const label = `plugins[${i}]${entry?.name ? ` (${entry.name})` : ""}`;
    if (typeof entry?.name !== "string" || !entry.name) problem(marketplaceFile, `${label} missing "name"`);
    else if (seenNames.has(entry.name)) problem(marketplaceFile, `${label} duplicate plugin name`);
    else seenNames.add(entry.name);

    if (entry?.source === undefined) return problem(marketplaceFile, `${label} missing "source"`);
    // Remote sources ({ "source": "github", ... } etc.) are not checked locally.
    if (isObject(entry.source)) return;
    if (typeof entry.source !== "string" || !entry.source) {
      return problem(marketplaceFile, `${label} "source" must be a path string or a source object`);
    }
    const dir = path.resolve(ROOT, entry.source);
    if (!isInside(ROOT, dir)) return problem(marketplaceFile, `${label} source ${entry.source} is outside the repository`);
    if (!isDir(dir)) return problem(marketplaceFile, `${label} source ${entry.source} does not exist`);
    if (listed.has(dir)) problem(marketplaceFile, `${label} source ${entry.source} is listed more than once`);
    listed.set(dir, entry);
  });

  for (const dir of pluginFolders) {
    if (!listed.has(dir)) problem(dir, "plugin folder is not listed in " + MARKETPLACE);
  }

  // Check every plugin folder and every listed local source (deduplicated).
  const toCheck = [...new Set([...pluginFolders, ...listed.keys()])].sort();
  for (const dir of toCheck) {
    const manifest = checkPlugin(dir);
    const entry = listed.get(dir);
    if (!manifest || !entry) continue;
    const manifestFile = path.join(dir, ".claude-plugin/plugin.json");
    if (entry.name && manifest.name && entry.name !== manifest.name) {
      problem(manifestFile, `name "${manifest.name}" does not match marketplace name "${entry.name}"`);
    }
    if (entry.version && manifest.version && entry.version !== manifest.version) {
      problem(manifestFile, `version "${manifest.version}" does not match marketplace version "${entry.version}"`);
    }
  }

  if (problems.length) {
    for (const p of problems) console.log(p);
    console.error(`\n${problems.length} problem(s) found.`);
    process.exit(1);
  }
  console.log(`OK: ${toCheck.length} plugin(s) validated.`);
}

try {
  main();
} catch (err) {
  // Never lose the problems found so far to an unexpected input shape.
  for (const p of problems) console.log(p);
  console.log(`scripts/validate.mjs: validator crashed: ${err?.stack ?? err}`);
  process.exit(2);
}
