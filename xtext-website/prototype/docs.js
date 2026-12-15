import {
  site,
  cssFiles,
  staticPages,
  sitePathRoutes,
  unsupportedPages,
  docsMenu,
  resolveDocFile
} from "./site-data.js";

const marked = window.marked;
const SITE_ROOT_URL = new URL("../", window.location.href);
const DOCUMENT_BASE_URL = new URL("../documentation/", window.location.href);
const TEMPLATE_SITE = { ...site, baseurl: ".." };
const FRONT_MATTER = /^---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m;
const TABLE_SEPARATOR = /^:?-+:?$/;

const pageTarget = document.getElementById("page-target");

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function lookup(object, path) {
  return path.split(".").reduce((value, key) => {
    if (value == null || typeof value !== "object" || !(key in value)) {
      return undefined;
    }
    return value[key];
  }, object);
}

function parseFrontMatter(source) {
  const match = FRONT_MATTER.exec(source);
  if (!match) {
    return { data: {}, body: source };
  }

  const data = {};
  let parent = null;

  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) {
      continue;
    }
    const entry = /^(\s*)([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!entry) {
      continue;
    }
    const indented = entry[1].length > 0;
    const key = entry[2];
    let value = entry[3].trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }

    if (!indented) {
      if (value === "") {
        parent = key;
        data[key] = {};
      } else {
        parent = null;
        data[key] = value;
      }
    } else if (parent) {
      data[parent][key] = value;
    }
  }

  return { data, body: source.slice(match[0].length) };
}

function expandLiquidVariables(text, pageData = {}, siteData = site) {
  return text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (match, expression) => {
    const name = expression.trim();
    let value;
    if (name.startsWith("page.")) {
      value = lookup(pageData, name.slice("page.".length));
    } else if (name.startsWith("site.")) {
      value = lookup(siteData, name.slice("site.".length));
    } else {
      value = lookup(pageData, name) ?? lookup(siteData, name);
    }
    return value == null ? match : String(value);
  });
}

function inlineText(markdown) {
  const container = document.createElement("div");
  container.innerHTML = marked.parseInline(markdown);
  return container.textContent || "";
}

function slugify(text) {
  return String(text)
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-");
}

function uniqueId(base, usedIds) {
  const normalized = base || "section";
  let id = normalized;
  let suffix = 1;
  while (usedIds.has(id)) {
    id = `${normalized}-${suffix}`;
    suffix++;
  }
  usedIds.add(id);
  return id;
}

function splitTableRow(line) {
  let value = line.trim();
  if (value.startsWith("|")) {
    value = value.slice(1);
  }
  if (value.endsWith("|")) {
    value = value.slice(0, -1);
  }

  const cells = [];
  let current = "";
  let inCode = false;
  for (let i = 0; i < value.length; i++) {
    const character = value[i];
    if (character === "\\" && value[i + 1] === "|") {
      current += "|";
      i++;
      continue;
    }
    if (character === "`") {
      inCode = !inCode;
      current += character;
      continue;
    }
    if (character === "|" && !inCode) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += character;
  }
  cells.push(current.trim());
  return cells;
}

function isTableSeparator(line) {
  if (!line.includes("|")) {
    return false;
  }
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => TABLE_SEPARATOR.test(cell));
}

function renderHeaderlessTable(lines, startIndex, separatorCells) {
  const rows = [];
  let index = startIndex + 1;
  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line.startsWith("|")) {
      break;
    }
    if (/^\|+$/.test(line)) {
      rows.push([]);
      index++;
      continue;
    }
    const cells = splitTableRow(line);
    if (cells.length !== separatorCells.length) {
      break;
    }
    rows.push(cells);
    index++;
  }
  if (!rows.length) {
    return null;
  }

  const body = rows
    .map((row) =>
      row.length
        ? `<tr>${row.map((cell) => `<td>${marked.parseInline(cell)}</td>`).join("")}</tr>`
        : "<tr></tr>"
    )
    .join("\n");

  return {
    html: `<table class="doc-table">\n<tbody>\n${body}\n</tbody>\n</table>`,
    nextIndex: index
  };
}

function convertImageTitleAttrs(line) {
  return line.replace(/!\[([^\]]*)\]\(([^)]+)\)\{:([^}]*)\}/g, (_, alt, src, attrs) => {
    const htmlAttrs = [];
    for (const match of attrs.matchAll(/([A-Za-z0-9_-]+)="([^"]*)"/g)) {
      if (["width", "height", "style", "class", "title"].includes(match[1])) {
        htmlAttrs.push(`${match[1]}="${escapeHtml(match[2])}"`);
      }
    }
    return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${htmlAttrs.length ? ` ${htmlAttrs.join(" ")}` : ""}>`;
  });
}

function preprocessMarkdown(source, frontMatter, usedIds) {
  const lines = expandLiquidVariables(source, frontMatter, TEMPLATE_SITE).split(/\r?\n/);
  const output = [];
  let fence = null;

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const fenceMatch = /^(?:\s*(?:\d+[.)]|[-*+])\s+)?\s*(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      if (!fence) {
        fence = { character: fenceMatch[1][0], length: fenceMatch[1].length };
      } else if (
        fenceMatch[1][0] === fence.character &&
        fenceMatch[1].length >= fence.length
      ) {
        fence = null;
      }
      output.push(line);
      continue;
    }

    if (!fence) {
      const heading = /^(#{1,6})\s+(.*)$/.exec(line);
      if (heading) {
        const level = heading[1].length;
        let content = heading[2].trim();
        let explicitId = null;
        const explicitMatch = /\s*\{#([^}]+)\}\s*$/.exec(content);
        if (explicitMatch) {
          explicitId = explicitMatch[1].trim();
          content = content.slice(0, explicitMatch.index).trim();
        }
        const id = explicitId || uniqueId(slugify(inlineText(content)), usedIds);
        if (explicitId) {
          usedIds.add(id);
        }
        const inner = marked.parseInline(content);
        output.push("", `<h${level} id="${escapeHtml(id)}">${inner}</h${level}>`, "");
        continue;
      }

      if (isTableSeparator(line)) {
        const previousLine = index > 0 ? lines[index - 1].trim() : "";
        if (!previousLine.startsWith("|")) {
          const separatorCells = splitTableRow(line);
          const table = renderHeaderlessTable(lines, index, separatorCells);
          if (table) {
            output.push("", table.html, "");
            index = table.nextIndex - 1;
            continue;
          }
        }
      }
    }

    output.push(convertImageTitleAttrs(line));
  }

  return output.join("\n");
}

function ensureHeadingIds(root, usedIds) {
  for (const heading of root.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
    if (!heading.id) {
      heading.id = uniqueId(slugify(heading.textContent.trim()), usedIds);
    } else {
      usedIds.add(heading.id);
    }
  }
}

function rewriteUrlAttribute(element, attribute, isLink) {
  const value = element.getAttribute(attribute);
  if (value == null) {
    return;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("#")) {
    return;
  }
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(trimmed)) {
    return;
  }

  const siteBase = site.baseurl.replace(/\/$/, "");
  if (trimmed.startsWith(`${siteBase}/`)) {
    if (!window.location.pathname.startsWith(`${siteBase}/`)) {
      element.setAttribute(attribute, trimmed.slice(siteBase.length));
    }
    return;
  }
  if (trimmed.startsWith("/")) {
    return;
  }

  if (isLink) {
    const docLink = /^(?:\.\/)?([A-Za-z0-9_.-]+\.(?:html|md))([?#].*)?$/.exec(trimmed);
    const resolved = docLink ? resolveDocFile(docLink[1]) : null;
    if (resolved) {
      element.setAttribute(
        attribute,
        `?file=${encodeURIComponent(resolved)}${docLink[2] ?? ""}`
      );
      return;
    }
  }

  element.setAttribute(attribute, new URL(trimmed, DOCUMENT_BASE_URL).href);
}

function rewriteLinks(root) {
  for (const anchor of root.querySelectorAll("a[href]")) {
    rewriteUrlAttribute(anchor, "href", true);
  }
  for (const image of root.querySelectorAll("img[src], source[src]")) {
    rewriteUrlAttribute(image, "src", false);
  }
}

function rewriteSiteRoutes(root) {
  const siteRootPath = SITE_ROOT_URL.pathname;
  for (const anchor of root.querySelectorAll("a[href]")) {
    const rawHref = anchor.getAttribute("href");
    if (!rawHref || rawHref.startsWith("?") || rawHref.startsWith("#")) {
      continue;
    }
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(rawHref)) {
      continue;
    }

    let url;
    try {
      url = new URL(rawHref, window.location.href);
    } catch {
      continue;
    }

    const relativePath =
      siteRootPath !== "/" && url.pathname.startsWith(siteRootPath)
        ? url.pathname.slice(siteRootPath.length)
        : url.pathname.replace(/^\/+/, "");
    if (Object.prototype.hasOwnProperty.call(sitePathRoutes, relativePath)) {
      anchor.setAttribute(
        "href",
        `${sitePathRoutes[relativePath]}${url.search}${url.hash}`
      );
      continue;
    }
    const docLink = /^documentation\/([A-Za-z0-9_.-]+\.(?:html|md))$/.exec(relativePath);
    const resolvedDoc = docLink ? resolveDocFile(docLink[1]) : null;
    if (resolvedDoc) {
      anchor.setAttribute(
        "href",
        `?file=${encodeURIComponent(resolvedDoc)}${url.search}${url.hash}`
      );
    }
  }
}

function highlightCode(root) {
  for (const code of root.querySelectorAll("pre > code")) {
    const className = code.getAttribute("class");
    if (!className || code.classList.contains("prettyprint")) {
      continue;
    }
    code.setAttribute("class", className.replace("language", "lang"));
    code.classList.add("prettyprint", "linenums");
  }
  if (typeof window.prettyPrint === "function") {
    window.prettyPrint();
  }
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec"
];
let postsPromise = null;

async function loadPosts() {
  if (!postsPromise) {
    postsPromise = fetch(new URL("posts.json", window.location.href), {
      cache: "no-store"
    }).then((response) => {
      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText} for posts.json`);
      }
      return response.json();
    });
  }
  return postsPromise;
}

function postDateParts(dateValue) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateValue ?? "");
  return match
    ? { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
    : null;
}

function formatPostDate(dateValue) {
  const parts = postDateParts(dateValue);
  if (!parts) {
    return dateValue ?? "";
  }
  return `${MONTH_NAMES[parts.month - 1]} ${parts.day}, ${parts.year}`;
}

function postTimestamp(post) {
  const parts = postDateParts(post.date);
  return parts ? Date.UTC(parts.year, parts.month - 1, parts.day) : 0;
}

function isVisiblePost(post) {
  if (post.published === false) {
    return false;
  }
  const timestamp = postTimestamp(post);
  return !timestamp || timestamp <= Date.now();
}

function visiblePosts(posts, category) {
  return posts
    .filter((post) => post.category === category && isVisiblePost(post))
    .sort((a, b) => postTimestamp(b) - postTimestamp(a));
}

async function renderPostContent(post) {
  const response = await fetch(new URL(`../${post.source}`, window.location.href), {
    cache: "no-store"
  });
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText} for ${post.source}`);
  }

  const { data, body } = parseFrontMatter(await response.text());
  const pageData = { ...post, ...data, path: post.source };
  if (post.extension === "md") {
    const usedIds = new Set();
    return marked.parse(preprocessMarkdown(body, pageData, usedIds), { gfm: true });
  }
  return expandLiquidVariables(body, pageData, TEMPLATE_SITE);
}

async function renderReleaseNotesPage() {
  pageTarget.innerHTML = '<p class="prototype-loading">Loading release notes…</p>';
  const posts = visiblePosts(await loadPosts(), "releasenotes").slice(0, 10);
  const rendered = await Promise.all(
    posts.map(async (post) => ({ post, html: await renderPostContent(post) }))
  );

  const toc = rendered
    .map(
      ({ post }) =>
        `<li><p><a href="#${escapeHtml(post.id)}">${escapeHtml(post.title)} &mdash; ${escapeHtml(formatPostDate(post.date))}</a></p></li>`
    )
    .join("\n");
  const sections = rendered
    .map(
      ({ post, html }) => `
<hr/>
<section id="${escapeHtml(post.id)}">
  <h1>${escapeHtml(post.title)}<small>&nbsp;&nbsp;${escapeHtml(formatPostDate(post.date))}</small></h1>
  <br/>
  ${html}
</section>`
    )
    .join("\n");

  pageTarget.innerHTML = `
<div id="page">
  <div class="inner">
    <div class="container">
      <br/>
      <div>
        <h3>Table of Contents</h3>
        <ul>${toc}</ul>
      </div>
      ${sections}
    </div>
  </div>
</div>`;
  rewriteSiteRoutes(pageTarget);
  highlightCode(pageTarget);
  document.title = "Xtext - Release Notes";
}

async function loadLegacyStyles() {
  const cssBase = new URL("../css/", window.location.href);
  const styles = await Promise.all(
    cssFiles.map(async (file) => {
      try {
        const response = await fetch(new URL(file, cssBase));
        if (!response.ok) {
          throw new Error(`${response.status} ${response.statusText}`);
        }
        let text = await response.text();
        text = text.replace(FRONT_MATTER, "");
        return expandLiquidVariables(text, {}, TEMPLATE_SITE);
      } catch (error) {
        console.warn(`Could not load ${file}:`, error);
        return "";
      }
    })
  );

  styles.forEach((css, index) => {
    if (!css) {
      return;
    }
    const style = document.createElement("style");
    style.dataset.source = cssFiles[index];
    style.textContent = css;
    document.head.append(style);
  });
}

function insertFragment(target, html, stripScripts) {
  const template = document.createElement("template");
  template.innerHTML = html;
  if (stripScripts) {
    for (const script of template.content.querySelectorAll("script")) {
      script.remove();
    }
  }
  target.replaceChildren(template.content);
}

async function loadShell() {
  const includesBase = new URL("../_includes/", window.location.href);
  const [headerResponse, footerResponse] = await Promise.all([
    fetch(new URL("header.html", includesBase)),
    fetch(new URL("footer.html", includesBase))
  ]);
  if (!headerResponse.ok || !footerResponse.ok) {
    throw new Error("Could not load site header/footer");
  }
  const headerHtml = expandLiquidVariables(await headerResponse.text(), {}, TEMPLATE_SITE);
  const footerHtml = expandLiquidVariables(await footerResponse.text(), {}, TEMPLATE_SITE);
  insertFragment(document.getElementById("site-header"), headerHtml, false);
  insertFragment(document.getElementById("site-footer"), footerHtml, true);
}

function renderDocsMenu(activeFile, target) {
  const menu = document.getElementById("nav-outline");
  menu.replaceChildren();

  for (const group of docsMenu) {
    const part = document.createElement("li");
    part.className = "nav-part";
    part.textContent = group.part;
    menu.append(part);

    for (const item of group.items) {
      const entry = document.createElement("li");
      const link = document.createElement("a");
      link.href = `?file=${encodeURIComponent(item.file)}`;
      link.textContent = item.title;
      if (item.file === activeFile) {
        link.classList.add("active");
        const sections = [...target.children].filter(
          (element) => element.tagName === "H2" && element.id
        );
        if (sections.length) {
          const sublist = document.createElement("ul");
          for (const heading of sections) {
            const subitem = document.createElement("li");
            const sublink = document.createElement("a");
            sublink.href = `#${heading.id}`;
            sublink.textContent = heading.textContent.trim();
            subitem.append(sublink);
            sublist.append(subitem);
          }
          entry.append(link, sublist);
        } else {
          entry.append(link);
        }
      } else {
        entry.append(link);
      }
      menu.append(entry);
    }
  }
}

async function renderDocsPage(file) {
  const response = await fetch(new URL(file, DOCUMENT_BASE_URL), { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText} for ${file}`);
  }

  const { data, body } = parseFrontMatter(await response.text());
  const usedIds = new Set();
  const markdown = preprocessMarkdown(body, data, usedIds);
  const pageData = { ...data, path: `documentation/${file}` };
  const editHref = `${site["edit-repo"]}${pageData.path}`;

  pageTarget.innerHTML = `
    <div class="page-content">
      <div class="wrapper">
        <div id="page">
          <div class="inner">
            <div id="maincontainer" class="container">
              <span class="edit-on-github pull-right">
                <a id="edit-markdown-link" href="${escapeHtml(editHref)}">Edit on Github</a>
              </span>
              <div class="span3" style="margin-left: 0px;">
                <div class="search-bar">
                  <img src="../images/search-gray.png"/>
                  <input type="search" id="google-search" onkeyup="startSearch(event);"/>
                </div>
                <ul id="nav-outline" style="margin-left: 0px;"></ul>
              </div>
              <div class="span8 doc-contents" id="markdown-target"></div>
            </div>
          </div>
        </div>
      </div>
    </div>`;

  const target = document.getElementById("markdown-target");
  target.innerHTML = marked.parse(markdown, { gfm: true });
  ensureHeadingIds(target, usedIds);
  rewriteLinks(target);
  renderDocsMenu(file, target);
  highlightCode(target);
  document.title = `Xtext - ${data.title || file}`;
}

function preprocessStaticPage(html, pageKey, pageData, latestRelease) {
  let text = expandLiquidVariables(html, pageData, TEMPLATE_SITE);
  if (pageKey === "download") {
    const title = latestRelease?.title ?? site.latestReleaseTitle;
    const href = latestRelease?.id
      ? `../releasenotes.html#${latestRelease.id}`
      : "../releasenotes.html";
    text = text.replace(
      /\{%\s*for post in site\.categories\.releasenotes limit:1\s*%\}[\s\S]*?\{%\s*endfor\s*%\}/,
      `<strong><a href="${escapeHtml(href)}">${escapeHtml(title)}</a></strong>`
    );
  }
  return text.replace(/\{%[\s\S]*?%\}/g, "");
}

function initHomePage() {
  const moveForkButton = () => {
    const forkButton = document.getElementById("fork-button");
    const navbar = document.querySelector(".navbar-inner");
    if (forkButton && navbar) {
      forkButton.style.top = `${navbar.offsetHeight}px`;
    }
  };
  moveForkButton();
  window.addEventListener("resize", moveForkButton);

  const $ = window.jQuery;
  if ($ && $.fn && $.fn.coverflow) {
    const $coverflow = $("#coverflow");
    if ($coverflow.length) {
      $coverflow.coverflow({
        active: 1,
        visibleAside: 2,
        overlap: 0.5,
        scale: 0.9,
        angle: 20,
        trigger: {
          itemfocus: true,
          swipe: true,
          mousewheel: false
        }
      });
      $("#coverflow :hidden").toggle();
      $(window).resize(() => {
        $coverflow.coverflow();
      });
    }
  }
}

async function renderStaticPage(pageKey) {
  const info = staticPages[pageKey];
  const response = await fetch(new URL(`../${info.path}`, window.location.href), {
    cache: "no-store"
  });
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText} for ${info.path}`);
  }

  const { data, body } = parseFrontMatter(await response.text());
  const pageData = { ...data, path: info.path };
  let latestRelease = null;
  if (pageKey === "download") {
    try {
      latestRelease = visiblePosts(await loadPosts(), "releasenotes")[0] ?? null;
    } catch (error) {
      console.warn("Could not determine latest release:", error);
    }
  }
  pageTarget.innerHTML = preprocessStaticPage(body, pageKey, pageData, latestRelease);
  rewriteSiteRoutes(pageTarget);
  highlightCode(pageTarget);
  document.title = `Xtext - ${data.title || info.title}`;
  if (pageKey === "home") {
    initHomePage();
  }
}

function renderMessage(title, message) {
  pageTarget.innerHTML = `
    <div id="page">
      <div class="container">
        <div class="row">
          <div class="span12">
            <h2>${escapeHtml(title)}</h2>
            <p>${escapeHtml(message)}</p>
            <p><a href="?page=home">Back to home</a></p>
          </div>
        </div>
      </div>
    </div>`;
  document.title = `Xtext - ${title}`;
}

function readRoute() {
  const params = new URLSearchParams(window.location.search);
  if (params.has("file")) {
    const requestedFile = params.get("file") || "index.html";
    const file = resolveDocFile(requestedFile);
    if (!file) {
      return { type: "message", title: "Documentation", message: `Unknown documentation file: ${requestedFile}` };
    }
    return { type: "docs", file };
  }

  const page = params.get("page") || "home";
  if (Object.prototype.hasOwnProperty.call(staticPages, page)) {
    return { type: "page", page };
  }
  if (page === "releasenotes") {
    return { type: "releaseNotes" };
  }
  if (Object.prototype.hasOwnProperty.call(unsupportedPages, page)) {
    return {
      type: "message",
      title: unsupportedPages[page],
      message: "This page is not part of the current client-side prototype increment yet."
    };
  }
  return { type: "message", title: "Not Found", message: `Unknown page: ${page}` };
}

function scrollToHash() {
  if (!window.location.hash || window.location.hash.length <= 1) {
    return;
  }
  const id = decodeURIComponent(window.location.hash.slice(1));
  const element = document.getElementById(id);
  if (element) {
    element.scrollIntoView();
  }
}

async function renderRoute() {
  const route = readRoute();
  if (route.type === "docs") {
    await renderDocsPage(route.file);
  } else if (route.type === "page") {
    await renderStaticPage(route.page);
  } else if (route.type === "releaseNotes") {
    await renderReleaseNotesPage();
  } else {
    renderMessage(route.title, route.message);
  }
  rewriteSiteRoutes(document.body);
  window.requestAnimationFrame(scrollToHash);
}

window.addEventListener("hashchange", scrollToHash);

window.startSearch = (event) => {
  if (event.key === "Enter" || event.keyCode === 13) {
    const query = `site:eclipse.dev/Xtext/documentation+${event.target.value}`;
    window.open(`https://www.google.com/search?q=${query}`, "_self");
  }
};

async function init() {
  if (!marked) {
    renderMessage("Error", "Could not load marked from the CDN.");
    return;
  }

  try {
    await Promise.all([loadLegacyStyles(), loadShell()]);
  } catch (error) {
    console.warn("Could not load site shell:", error);
  }

  try {
    await renderRoute();
  } catch (error) {
    renderMessage("Error", `Could not render page: ${error.message}`);
  }
}

init();
