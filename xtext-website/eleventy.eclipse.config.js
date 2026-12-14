import markdownIt from "markdown-it";
import markdownItAnchor from "markdown-it-anchor";
import markdownItAttrs from "markdown-it-attrs";
import Prism from "prismjs";
import "prismjs/components/prism-java.js";
import createHighlight from "../scripts/markdown-highlight.mjs";
import { slugifyHeading } from "../scripts/markdown-slug.mjs";
import headerlessTables from "../scripts/markdown-tables.mjs";

const highlight = createHighlight(Prism);

const mdOptions = {
  html: true,
  linkify: true,
  typographer: true
};

const md = markdownIt({ ...mdOptions, highlight })
  .use(markdownItAnchor, { slugify: slugifyHeading })
  .use(markdownItAttrs)
  .use(headerlessTables);

export default function(eleventyConfig) {
  eleventyConfig.setLibrary("md", md);

  eleventyConfig.addCollection("documentation", (api) =>
    api.getFilteredByGlob("documentation/*.md")
  );

  eleventyConfig.ignores.add("_posts");
  eleventyConfig.ignores.add("community.html");
  eleventyConfig.ignores.add("download.html");
  eleventyConfig.ignores.add("releasenotes.html");
  eleventyConfig.ignores.add("index.html");
  eleventyConfig.ignores.add("_layouts/*.html");
  eleventyConfig.ignores.add("_includes");
  eleventyConfig.ignores.add("README.md");
  eleventyConfig.ignores.add("documentation.html");


  eleventyConfig.addGlobalData("eleventyComputed.permalink", () => {
    return (data) => {
      if (data.page.filePathStem && data.page.filePathStem.startsWith("/documentation/")) {
        return `/${data.page.fileSlug}.html`;
      }
      return data.permalink;
    };
  });

  return {
    dir: {
      input: ".",
      output: process.env.HELP_OUT || "../../xtext/org.eclipse.xtext.doc/contents",
      includes: "_includes/eclipse",
      layouts: "_layouts/eclipse",
      data: "_data"
    },
    templateFormats: ["md", "html"],
    markdownTemplateEngine: "liquid",
    htmlTemplateEngine: "liquid"
  };
}
