# Xtend Website

This is the Xtend website (https://eclipse.dev/Xtext/xtend/).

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
# Build the site (outputs to ../xtext-website/_site/xtend/)
npm run build

# Start development server with hot reload
npm run serve
```

The site will be available at http://localhost:8080.

The build output goes to `../xtext-website/_site/xtend/` so both sites can be
deployed together. Set `XTEND_OUT` to write elsewhere, e.g.
`XTEND_OUT=/tmp/xtend-site npm run build`.

### Eclipse Help Output

The `org.eclipse.xtend.doc` plug-in contains generated content; its sources are
the markdown in `documentation/`.

```bash
# write to ../.help-out/xtend for inspection/diffing
npm run build:help
# write straight into the sibling xtext checkout
npm run build:help -- --xtext-repo ../xtext --install
```

`--install` replaces everything in `org.eclipse.xtend.doc/contents/` except
`book.css` and `code.css` and regenerates `toc.xml`; pages without a source are
removed.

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

## Deployment

The Xtend site builds into `../xtext-website/_site/xtend/` so both sites can be deployed together.