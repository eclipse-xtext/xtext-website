# Client-side documentation prototype

This directory contains an experimental prototype that renders the Xtext
documentation in the browser, similar to the approach used by
[oomph-website](https://github.com/eclipse-oomph/oomph-website): raw Markdown
files plus an HTML shell using `marked`, with no Jekyll/Eleventy build step.

## Running

Serve the `xtext-website` directory and open `/prototype/`:

```bash
cd xtext-website
python3 -m http.server 8080
# http://localhost:8080/prototype/
```

## What the prototype does

- Fetches `documentation/?file=<name>` as plain text and renders it with
  `marked` from a CDN.
- Strips YAML front matter and expands `{{page.*}}` / `{{site.*}}` variables
  from static data in `site-data.js`.
- Converts `{#anchor}` heading attributes into heading IDs and generates
  unique IDs for other headings.
- Supports kramdown-style headerless tables by preprocessing them into HTML
  tables.
- Rewrites relative Markdown links/images to the documentation directory and
  internal documentation pages to `?file=...`.
- Builds the documentation menu and in-page table of contents client-side.

This is a prototype only: there is no pre-rendered HTML for crawlers/no-JS
users, no static `toc.xml`/Eclipse Help output, no syntax highlighting, and no
build-time link validation.
