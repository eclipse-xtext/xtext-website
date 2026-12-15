# Client-side website prototype

This directory contains an experimental prototype that renders the Xtext
website in the browser, similar to the approach used by
[oomph-website](https://github.com/eclipse-oomph/oomph-website): raw source
files plus a client-side shell, with no Jekyll/Eleventy build step.

## Running

Serve the `xtext-website` directory and open `/prototype/`:

```bash
cd xtext-website
python3 -m http.server 8080
# http://localhost:8080/prototype/
```

Routes:

- `?page=home` (default) — homepage from `index.html`
- `?page=download` — download page from `download.html`
- `?page=community` — community page from `community.html`
- `?file=<doc>.md` / `?file=<doc>.html` — documentation viewer
  (e.g. `?file=350_continuous_integration.html`)
- `?page=releasenotes` — latest 10 published release notes

## What the prototype does

- Loads the original site header/footer from `_includes/` and the existing
  site stylesheets/scripts from `css/` and `js/` at runtime, expanding
  `{{ site.baseurl }}` templates in the CSS/HTML.
- Fetches the HTML for the static pages and expands their Liquid variables;
  the download page's latest-release link is resolved from the post manifest.
- Loads `posts.json` to render the latest 10 published release notes and their
  post bodies in the browser (old `.html` posts are expanded directly, `.md`
  posts go through the same Markdown pipeline). Regenerate the manifest with:
  ```bash
  node prototype/generate-posts.mjs
  ```
- Loads the original Markdown documentation and renders it with `marked` from a
  CDN, stripping YAML front matter and expanding `{{page.*}}` / `{{site.*}}`
  variables from static data in `site-data.js`.
- Converts `{#anchor}` heading attributes into heading IDs and generates
  unique IDs for other headings.
- Supports kramdown-style headerless tables by preprocessing them into HTML
  tables.
- Rewrites relative Markdown links/images to the documentation directory and
  internal documentation pages to `?file=...`.
- Builds the docs search bar, docs menu, active-page section links, and "Edit
  on Github" links client-side.
- Applies the existing Prettify syntax highlighting scripts after rendering.

This is a prototype only: news collections and `feed.xml` are not rendered
yet, old clean URLs are not preserved, there is no pre-rendered HTML for
crawlers/no-JS users, no static `toc.xml`/Eclipse Help output, no Xtend
site/docs, and no build-time link validation.
