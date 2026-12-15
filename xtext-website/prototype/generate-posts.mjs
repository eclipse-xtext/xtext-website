#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const prototypeDir = path.dirname(fileURLToPath(import.meta.url));
const siteDir = path.resolve(prototypeDir, "..");
const postsDir = path.join(siteDir, "_posts");

function parseFrontMatter(source) {
  const match = /^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(source);
  if (!match) {
    return {};
  }
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) {
      continue;
    }
    const entry = /^\s*([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!entry) {
      continue;
    }
    let value = entry[2].trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    data[entry[1]] = value;
  }
  return data;
}

function dateParts(dateValue) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateValue ?? "");
  return match ? { year: match[1], month: match[2], day: match[3] } : null;
}

function collectPosts() {
  const posts = [];
  for (const category of fs.readdirSync(postsDir, { withFileTypes: true })) {
    if (!category.isDirectory()) {
      continue;
    }
    const categoryDir = path.join(postsDir, category.name);
    for (const entry of fs.readdirSync(categoryDir, { withFileTypes: true })) {
      if (!entry.isFile() || !/\.(?:md|html)$/.test(entry.name)) {
        continue;
      }
      const source = `_posts/${category.name}/${entry.name}`;
      const text = fs.readFileSync(path.join(categoryDir, entry.name), "utf8");
      const metadata = parseFrontMatter(text);
      const filenameDate = /^(\d{4}-\d{2}-\d{2})/.exec(entry.name)?.[1] ?? "";
      const date = metadata.date || filenameDate;
      const parts = dateParts(date) ?? dateParts(filenameDate);
      if (!parts) {
        console.warn(`Skipping ${source}: no date`);
        continue;
      }
      const slug = entry.name
        .replace(/^\d{4}-\d{2}-\d{2}-/, "")
        .replace(/\.(?:md|html)$/, "");
      const extension = path.extname(entry.name).slice(1);
      const published = metadata.published == null ? true : metadata.published !== "false";
      posts.push({
        source,
        category: category.name,
        title: metadata.title || slug,
        date,
        author: metadata.author || null,
        published,
        slug,
        extension,
        id: `/${category.name}/${parts.year}/${parts.month}/${parts.day}/${slug}`
      });
    }
  }

  posts.sort((a, b) => {
    const dateCompare = String(b.date).localeCompare(String(a.date));
    return dateCompare !== 0 ? dateCompare : a.id.localeCompare(b.id);
  });
  return posts;
}

const posts = collectPosts();
const output = path.join(prototypeDir, "posts.json");
fs.writeFileSync(output, `${JSON.stringify(posts, null, 2)}\n`);
console.log(`Wrote ${posts.length} posts to ${path.relative(process.cwd(), output)}`);
