// markdown-it highlight callback.
//
// Returning "" makes markdown-it emit the default escaped
// <pre><code class="language-…"> block, which is important: the 11ty
// syntax-highlight plugin returns raw code for unknown languages and lets
// "<Person>" and similar source text become HTML tags.
export default function createHighlight(Prism) {
  return function highlight(code, language) {
    const lang = (language || "").split("/")[0].trim();
    if (!lang || !Prism.languages[lang]) return "";
    return `<pre class="language-${lang}"><code class="language-${lang}">${Prism.highlight(
      code,
      Prism.languages[lang],
      lang
    )}</code></pre>`;
  };
}
