import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import markdownIt from "markdown-it";
import markdownItAnchor from "markdown-it-anchor";
import markdownItAttrs from "markdown-it-attrs";
import Prism from "prismjs";
import "prismjs/components/prism-java.js";
import createHighlight from "../scripts/markdown-highlight.mjs";
import { slugifyHeading } from "../scripts/markdown-slug.mjs";
import headerlessTables from "../scripts/markdown-tables.mjs";

const SITE_DIR = path.dirname(fileURLToPath(import.meta.url));

const highlight = createHighlight(Prism);

const mdOptions = {
  html: true,
  linkify: true,
  typographer: true
};

const md = markdownIt({ ...mdOptions, highlight })
  .use(markdownItAnchor, {
    slugify: slugifyHeading,
    permalink: markdownItAnchor.permalink.headerLink()
  })
  .use(markdownItAttrs)
  .use(headerlessTables);

const byNewest = (a, b) => b.date - a.date;

const postPages = (api, dir) => [
  ...api.getFilteredByGlob(`${dir}/*.md`),
  ...api.getFilteredByGlob(`${dir}/*.html`)
].sort(byNewest);

const xmlEscape = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export default function(eleventyConfig) {
  eleventyConfig.setLibrary("md", md);

  eleventyConfig.ignores.add("README.md");

  eleventyConfig.addPassthroughCopy("css");
  eleventyConfig.addPassthroughCopy("js");
  eleventyConfig.addPassthroughCopy("images");
  eleventyConfig.addPassthroughCopy("documentation/images");
  eleventyConfig.addPassthroughCopy({"favicon.ico": "favicon.ico"});
  eleventyConfig.addPassthroughCopy({"favicon.png": "favicon.png"});

  eleventyConfig.addCollection("releasenotes", (api) => postPages(api, "_posts/releasenotes"));
  eleventyConfig.addCollection("news", (api) => postPages(api, "_posts/news"));
  eleventyConfig.addCollection("allPosts", (api) =>
    [...postPages(api, "_posts/releasenotes"), ...postPages(api, "_posts/news")].sort(byNewest)
  );

  eleventyConfig.addCollection("documentation", (api) =>
    api.getFilteredByGlob("documentation/*.md")
  );

  eleventyConfig.addFilter("date", (dateObj, format) => {
    if (!(dateObj instanceof Date)) {
      dateObj = new Date(dateObj);
    }
    const options = { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' };
    return dateObj.toLocaleDateString('en-US', options);
  });

  eleventyConfig.addFilter("date_to_rfc822", (dateObj) => new Date(dateObj).toUTCString());
  eleventyConfig.addFilter("xml_escape", xmlEscape);

  // Render the body of a post without its layout, resolving the site.*
  // variables that the markdown sources still contain.
  eleventyConfig.addFilter("post_body", (post, site) => {
    const input = post?.data?.page?.inputPath ?? post?.inputPath;
    if (!input) return "";
    const file = path.isAbsolute(input) ? input : path.resolve(SITE_DIR, input);
    let body = fs.readFileSync(file, "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
    body = body.replace(/\{\{\s*site\.([\w.-]+)\s*\}\}/g, (_, key) => {
      const value = key
        .split(".")
        .reduce((obj, part) => (obj == null ? obj : obj[part]), site);
      return value == null ? "" : String(value);
    });
    return md.render(body);
  });

  eleventyConfig.addGlobalData("buildTime", () => new Date());

  eleventyConfig.addTemplateFormats("xml");
  eleventyConfig.addExtension("xml", { key: "liquid" });

  return {
    dir: {
      input: ".",
      output: "_site",
      includes: "_includes",
      layouts: "_layouts",
      data: "_data"
    },
    templateFormats: ["md", "html", "liquid", "njk", "xml"],
    markdownTemplateEngine: "liquid",
    htmlTemplateEngine: "liquid"
  };
}
