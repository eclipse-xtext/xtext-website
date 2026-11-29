# Xtext Website

This is the main Xtext website (https://eclipse.dev/Xtext/).

## Building with Eleventy (11ty)

### Prerequisites

- Node.js 18 or later
- npm

### Installation

```bash
npm install
```

### Development

```bash
# Build the site
npm run build

# Start development server with hot reload
npm run serve
```

The site will be available at http://localhost:8080. Output is written to `_site/`.

### Eclipse Help Output

To generate documentation for Eclipse IDE help:

```bash
npm run build:help
```

This renders the documentation pages, copies `documentation/images`, generates
`toc.xml` and writes everything to `../.help-out/xtext` (repository root).
Pass `--install` to sync the result into the sibling xtext repository:

```bash
npm run build:help -- --xtext-repo ../xtext --install
```

The output is the `contents/` folder of `org.eclipse.xtext.doc` /
`org.eclipse.xtend.doc`.

## Project Structure

```
_data/           # Global site data (site.js)
_includes/       # Partials (head.html, header.html, footer.html)
_layouts/        # Page templates
_posts/          # Release notes and news
documentation/   # Documentation pages
```

## Adding Content

### Release Notes

Create files in `_posts/releasenotes/` with naming: `YYYY-MM-DD-version-X-Y-Z.md`

### Documentation

Add markdown files to `documentation/` with front matter:

```yaml
---
layout: documentation
title: Topic Title
---
```

## Updating Eclipse Help in the Xtext Repository

The `org.eclipse.xtext.doc` plug-in contains generated content; do not edit
`contents/` by hand.

1. Edit the markdown in `documentation/`
2. Check the website rendering with `npm run serve`
3. Generate and install the help content:
   ```bash
   npm run build:help -- --xtext-repo ../xtext --install
   ```
4. Commit here and in the xtext repository

Without `--install`, `npm run build:help` writes to `.help-out/xtext` so the
result can be diffed against the xtext checkout. The install step replaces
everything in `contents/` except `book.css` and `code.css`; pages without a
source are removed. `toc.xml` is generated from the documentation sources.
