#!/usr/bin/env node
/**
 * Build the Eclipse Help content for one of the doc plug-ins.
 *
 *   node scripts/build-help.mjs xtext [--out DIR] [--xtext-repo DIR] [--install]
 *   node scripts/build-help.mjs xtend [--out DIR] [--xtext-repo DIR] [--install]
 *
 * Source of truth is this repository (documentation/*.md). The output is the
 * `contents/` folder of org.eclipse.xtext.doc / org.eclipse.xtend.doc:
 * flat HTML pages, images/, book.css, code.css and toc.xml.
 *
 * Without --install everything is written to .help-out/<site> so it can be
 * diffed against the committed output in the xtext repository.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SITES = {
  xtext: {
    dir: "xtext-website",
    docProject: "org.eclipse.xtext.doc",
    cssSource: "org.eclipse.xtext.doc/contents",
  },
  xtend: {
    dir: "xtend-website",
    docProject: "org.eclipse.xtend.doc",
    cssSource: "org.eclipse.xtend.doc/contents",
  },
};

function fail(msg) {
  console.error(`build-help: ${msg}`);
  process.exit(1);
}

function parseArgs(argv) {
  const opts = { site: null, out: null, xtextRepo: null, install: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--out") opts.out = argv[++i];
    else if (a === "--xtext-repo") opts.xtextRepo = argv[++i];
    else if (a === "--install") opts.install = true;
    else if (a.startsWith("-")) fail(`unknown option ${a}`);
    else if (!opts.site) opts.site = a;
    else fail(`unexpected argument ${a}`);
  }
  if (!opts.site || !SITES[opts.site]) {
    fail(`usage: build-help.mjs <${Object.keys(SITES).join("|")}> [--out DIR] [--xtext-repo DIR] [--install]`);
  }
  opts.out = path.resolve(opts.out ?? path.join(ROOT, ".help-out", opts.site));
  opts.xtextRepo = path.resolve(opts.xtextRepo ?? path.join(ROOT, "..", "xtext"));
  return opts;
}

/* ------------------------------------------------------------------ */
/* toc.xml - port of releng/gen_toc.jar (org.xtext.tocgen.TocGenerator) */
/* ------------------------------------------------------------------ */

const TAB = "\t";

const javaSplit = (line) => {
  const parts = line.split(":");
  while (parts.length && parts[parts.length - 1] === "") parts.pop();
  return parts;
};

// Java: first line must be "---", then "key: value" until a line starting with "---".
function readVariables(file) {
  const vars = new Map();
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return vars;
  }
  const lines = text.split(/\r?\n/);
  if (!lines.length || !lines[0].startsWith("---")) return vars;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("---")) break;
    const parts = javaSplit(line);
    if (parts.length === 2) vars.set(`page.${parts[0].trim()}`, parts[1].trim());
  }
  return vars;
}

// Lines starting with "#" are sections - including ones inside code fences,
// exactly like the original Java tool.
function* sections(text) {
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("#")) yield line;
  }
}

function sectionLevel(section) {
  let level = 0;
  while (level < section.length && section[level] === "#") level++;
  return level;
}

// Expands {{page.xxx}}; drops every other brace character; stops at " {#anchor".
function sectionName(section, vars) {
  let name = "";
  let exprStart = -1;
  for (let i = 0; i < section.length; i++) {
    const c = section[i];
    if (c === "{") {
      if (i >= 1 && section[i - 1] === "{" && exprStart < 0) exprStart = i + 1;
      continue;
    }
    if (c === "}") {
      if (i < section.length - 1 && section[i + 1] === "}" && exprStart >= 0) {
        const expr = section.substring(exprStart, i);
        let value = vars.get(expr);
        // The website used {{page.title}}; Eleventy templates use {{ title }}.
        if (value === undefined) value = vars.get(`page.${expr.trim()}`);
        name += value === undefined ? "null" : String(value);
        exprStart = -1;
        i++;
      }
      continue;
    }
    if (c === "#") {
      if (name.length > 0) break;
      continue;
    }
    if (exprStart < 0) name += c;
  }
  return name.trim();
}

function sectionAnchor(section, vars) {
  const open = section.indexOf("{");
  const close = section.indexOf("}");
  if (open >= 0 && close > open) {
    const anchor = section.substring(open + 1, close);
    return anchor.startsWith("#") ? anchor.substring(1) : anchor;
  }
  const name = sectionName(section, vars).toLowerCase();
  let out = "";
  for (let i = 0; i < name.length; i++) {
    const c = name[i];
    if (/[\p{L}\p{N}]/u.test(c) || c === "-") out += c;
    else if (c === " ") out += "-";
  }
  return out;
}

function writeToc(docsDir, outFile) {
  const entries = fs
    .readdirSync(docsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".md") && !e.name.startsWith("index"))
    .map((e) => e.name)
    .sort();

  if (!entries.length) fail(`no .md files in ${docsDir}`);

  const indexFile = ["index.md", "index.html"]
    .map((f) => path.join(docsDir, f))
    .find((f) => fs.existsSync(f));
  const rootLabel = indexFile ? readVariables(indexFile).get("page.part") ?? "" : "";

  let indent = 1;
  const lines = [];
  const write = (s) => lines.push(TAB.repeat(indent) + s);

  lines.push('<?xml version="1.0" encoding="ISO-8859-1"?>');
  lines.push(`<toc topic="contents/index.html" label="${rootLabel}">`);

  let lastPart = null;
  for (const file of entries) {
    const base = file.slice(0, -3);
    const source = path.join(docsDir, file);
    const vars = readVariables(source);
    const part = vars.get("page.part");

    if (part !== lastPart) {
      if (lastPart !== null) {
        indent--;
        write("</topic>");
      }
      write(`<topic href="contents/${base}.html" label="${part}">`);
      indent++;
    }

    // depth === 0 means the page title topic has not been written yet.
    let depth = 0;
    for (const section of sections(fs.readFileSync(source, "utf8"))) {
      const name = sectionName(section, vars);
      const level = sectionLevel(section);
      if (depth === 0) {
        write(`<topic href="contents/${base}.html" label="${name}">`);
        indent++;
        depth = 1;
      } else if (level <= 3) {
        for (let cur = level; cur <= depth; cur++) {
          indent--;
          write("</topic>");
        }
        const anchor = sectionAnchor(section, vars);
        write(`<topic href="contents/${base}.html#${anchor}" label="${name}">`);
        indent++;
        depth = level > depth + 1 ? depth + 1 : level;
      }
    }
    for (let i = 1; i <= depth; i++) {
      indent--;
      write("</topic>");
    }
    lastPart = part;
  }

  indent--;
  write("</topic>");
  lines.push("</toc>");
  fs.writeFileSync(outFile, lines.join("\n") + "\n");
}

/* ------------------------------------------------------------------ */
/* HTML                                                               */
/* ------------------------------------------------------------------ */

function frontmatterMeta(file) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
  const m = text.match(/^meta:\s*(.*)$/m);
  return m ? m[1].trim() : null;
}

function collectHtml(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) collectHtml(p, acc);
    else if (entry.name.endsWith(".html")) acc.push(p);
  }
  return acc;
}

function buildHtml(site, docsDir, tmpDir, outDir) {
  const siteDir = path.join(ROOT, site.dir);
  const eleventy = path.join(siteDir, "node_modules", ".bin", "eleventy");
  if (!fs.existsSync(eleventy)) fail(`missing ${eleventy}; run npm install in ${site.dir}`);

  execFileSync(eleventy, ["--config=eleventy.eclipse.config.js"], {
    cwd: siteDir,
    env: { ...process.env, HELP_OUT: tmpDir },
    stdio: "inherit",
  });

  // Eleventy emits documentation/<slug>.html (or flattened, depending on the
  // permalink config) - normalise both to the flat Eclipse Help layout.
  const sources = new Map(); // "index.html" | "304_ide_concepts.html" -> source path
  for (const f of fs.readdirSync(docsDir)) {
    if (f.endsWith(".md")) sources.set(`${f.slice(0, -3)}.html`, path.join(docsDir, f));
    else if (f.endsWith(".html")) sources.set(f, path.join(docsDir, f));
  }

  const built = new Map();
  for (const f of collectHtml(tmpDir)) built.set(path.basename(f), f);

  let count = 0;
  for (const [name, source] of sources) {
    // Eleventy derives fileSlug "documentation" for documentation/index.html,
    // so an index page is emitted as documentation.html.
    const candidates = name === "index.html" ? ["documentation.html", "index.html"] : [name];
    const html = candidates.map((c) => built.get(c)).find(Boolean);
    if (!html) fail(`Eleventy did not render ${source}`);
    let body = fs.readFileSync(html, "utf8");
    const meta = frontmatterMeta(source);
    if (meta) body = body.replace(/<head>/, `<head>\n${TAB}${meta}`);
    fs.writeFileSync(path.join(outDir, name), body);
    count++;
  }

  // documentation/images -> contents/images
  const images = path.join(docsDir, "images");
  if (fs.existsSync(images)) {
    fs.cpSync(images, path.join(outDir, "images"), { recursive: true });
  }

  return count;
}

function copyCss(site, xtextRepo, outDir) {
  const cssDir = path.join(xtextRepo, site.cssSource);
  for (const name of ["book.css", "code.css"]) {
    const from = path.join(cssDir, name);
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(outDir, name));
    else console.warn(`build-help: warning: ${from} not found; keeping no ${name}`);
  }
}

function install(site, xtextRepo, outDir) {
  const target = path.join(xtextRepo, site.docProject, "contents");
  if (!fs.existsSync(target)) fail(`${target} does not exist`);
  for (const name of fs.readdirSync(target)) {
    // The stylesheets are committed in the doc project, everything else is generated.
    if (name === "book.css" || name === "code.css") continue;
    fs.rmSync(path.join(target, name), { recursive: true, force: true });
  }
  fs.cpSync(outDir, target, { recursive: true, force: true });
  console.log(`build-help: installed into ${target}`);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const site = SITES[opts.site];
  const siteDir = path.join(ROOT, site.dir);
  const docsDir = path.join(siteDir, "documentation");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `help-${opts.site}-`));

  try {
    fs.rmSync(opts.out, { recursive: true, force: true });
    fs.mkdirSync(opts.out, { recursive: true });

    const pages = buildHtml(site, docsDir, tmpDir, opts.out);
    copyCss(site, opts.xtextRepo, opts.out);
    writeToc(docsDir, path.join(opts.out, "toc.xml"));

    if (opts.install) install(site, opts.xtextRepo, opts.out);
    console.log(`build-help: ${pages} pages -> ${opts.out}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
