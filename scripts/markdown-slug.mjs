// Match markdown-it-anchor's default slugifier so TOC anchors and rendered
// heading IDs stay in sync.
export function slugifyHeading(value) {
  return encodeURIComponent(String(value).trim().toLowerCase().replace(/\s+/g, "-"));
}
