# Eclipse Xtext Website

This repository contains the websites [https://eclipse.dev/Xtext/](https://eclipse.dev/Xtext) and [https://eclipse.dev/Xtext/xtend](https://eclipse.dev/Xtext/xtend). For general information about Xtext, see the [main repository](https://github.com/eclipse/xtext).

The [published](https://github.com/eclipse/xtext-website/tree/published) branch corresponds to what is published on the actual websites. Fixes that should be made visible immediately must be committed there. The [main](https://github.com/eclipse/xtext-website/tree/main) branch is used to write documentation and release notes for the next major or minor release of Xtext.

## Building the Websites

The websites are built with [Eleventy (11ty)](https://www.11ty.dev/), a modern static site generator.

### Prerequisites

- Node.js 18 or later
- npm

### Quick Start

```bash
# Build Xtext website
cd xtext-website
npm ci          # reproducible, uses package-lock.json (npm install also works)
npm run build

# Build Xtend website (outputs to xtext-website/_site/xtend)
cd ../xtend-website
npm ci
npm run build
```

### Development Server

```bash
# Start local development server with hot reload
cd xtext-website
npm run serve
# Opens at http://localhost:8080

cd xtend-website
npm run serve
# Opens at http://localhost:8080
```

### Build Output

- `xtext-website/_site/` - Xtext website
- `xtext-website/_site/xtend/` - Xtend website (built into parent's output)

## Project Structure

```
scripts/
├── build-help.mjs           # Eclipse Help generator (renders + toc.xml)
├── markdown-highlight.mjs   # escaping Prism highlighter
└── markdown-tables.mjs      # kramdown headerless tables

xtext-website/
├── _data/           # Global data files (site.js)
├── _includes/       # Partials (head.html, header.html, footer.html)
├── _layouts/        # Page templates
│   └── eclipse/     # Eclipse help specific layouts
├── _posts/          # Blog posts and release notes
│   ├── news/
│   └── releasenotes/
├── documentation/   # Documentation pages
├── css/, js/        # Static assets
├── eleventy.config.js        # Main 11ty config
└── eleventy.eclipse.config.js # Eclipse help output config

xtend-website/
├── _data/           # Global data files (site.js)
├── _includes/       # Partials
├── _layouts/        # Page templates
├── documentation/   # Documentation pages
└── eleventy.config.js
```

## Eclipse Help Documentation

`org.eclipse.xtext.doc` and `org.eclipse.xtend.doc` in the [Xtext repository](https://github.com/eclipse/xtext) contain generated HTML, not documentation sources. The sources are the pages in `xtext-website/documentation/` and `xtend-website/documentation/`; `scripts/build-help.mjs` renders them with the Eclipse layouts, copies images and CSS, and generates `toc.xml`.

```bash
cd xtext-website   # or xtend-website
npm ci
# write to ../.help-out/<site> for inspection/diffing
npm run build:help
# write straight into the sibling xtext checkout
npm run build:help -- --xtext-repo ../xtext --install
```

`--install` replaces everything in the doc project's `contents/` except `book.css` and `code.css`, so pages without a source (former orphans) are removed. The xtext checkout defaults to `../xtext`; use `--xtext-repo` for another location.

To check drift without touching the xtext repository (from `xtext-website`):

```bash
npm run build:help
diff -r ../.help-out/xtext ../xtext/org.eclipse.xtext.doc/contents
```

### Eclipse Help Structure

The output uses a simplified layout (`_layouts/eclipse/documentation.html`):
- `book.css` and `code.css` from the doc project, no website navigation
- flat pages (`documentation/foo.md` → `contents/foo.html`), images under `contents/images/`
- `toc.xml` generated from `part`/`title` front matter and the `{#anchor}` heading ids

## Adding New Content

### Release Notes

Create a new file in `_posts/releasenotes/`:

```markdown
---
layout: post
title: Version X.Y.Z
date: 2026-01-15
---

## New Features
...

## Bug Fixes
...
```

### Documentation Pages

Create in `documentation/` with front matter:

```markdown
---
layout: documentation
title: My Topic
---

# My Topic

Content here...
```

## Deployment

The sites are deployed via Jenkins CI to GitHub Pages. See `Jenkinsfile` for build configuration.

## Migration from Jekyll

This site was migrated from Jekyll to Eleventy. Key changes:
- `page.title` → `title` (front matter variables are top-level)
- `page.path` → `page.inputPath` (for edit links)
- `site.edit-repo` → `site['edit-repo']` (bracket notation for hyphenated keys)
- Layouts remain in `_layouts/`, includes in `_includes/`
- Collections defined in `eleventy.config.js` instead of `_config.yml`
