/**
 * kramdown (GFM) allows tables without a header row, starting with a
 * separator line:
 *
 *   |:---|---:|
 *   | a | b |
 *
 * CommonMark/markdown-it requires a header row first, so it renders such
 * tables as literal text. This block rule restores the kramdown behaviour
 * and emits a <tbody>-only table.
 */
const SEPARATOR = /^:?-+:?$/;

const splitRow = (line) => {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|")) s = s.slice(0, -1);

  const cells = [];
  let current = "";
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\" && s[i + 1] === "|") {
      current += "|";
      i++;
      continue;
    }
    if (c === "`") {
      inCode = !inCode;
      current += c;
      continue;
    }
    if (c === "|" && !inCode) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += c;
  }
  cells.push(current.trim());
  return cells;
};

export default function headerlessTables(md) {
  const rule = (state, startLine, endLine, silent) => {
    const lineStart = state.bMarks[startLine] + state.tShift[startLine];
    const lineEnd = state.eMarks[startLine];
    const line = state.src.slice(lineStart, lineEnd).trim();
    if (!line.startsWith("|")) return false;

    const separator = splitRow(line);

    // kramdown also renders a line consisting only of pipes as an empty table
    if (/^\|+$/.test(line)) {
      if (silent) return true;
      const token = state.push("kramdown_table", "table", 0);
      token.block = true;
      token.map = [startLine, startLine + 1];
      token.rows = [[]];
      state.line = startLine + 1;
      return true;
    }

    if (!separator.length || !separator.every((cell) => SEPARATOR.test(cell))) return false;

    const rows = [];
    let nextLine = startLine + 1;
    while (nextLine < endLine) {
      const start = state.bMarks[nextLine] + state.tShift[nextLine];
      const end = state.eMarks[nextLine];
      const raw = state.src.slice(start, end).trim();
      if (!raw.startsWith("|")) break;
      if (raw.replace(/[\s|]/g, "") === "") {
        rows.push([]);
        nextLine++;
        continue;
      }
      const cells = splitRow(raw);
      if (cells.length !== separator.length) break;
      rows.push(cells);
      nextLine++;
    }

    if (!rows.length) return false;
    if (silent) return true;

    const token = state.push("kramdown_table", "table", 0);
    token.block = true;
    token.map = [startLine, nextLine];
    token.rows = rows;

    state.line = nextLine;
    return true;
  };

  md.block.ruler.before("table", "kramdown_table", rule);

  md.renderer.rules.kramdown_table = (tokens, idx) => {
    const rows = tokens[idx].rows;
    const body = rows
      .map((row) =>
        row.length
          ? `<tr>${row.map((cell) => `<td>${md.renderInline(cell)}</td>`).join("")}</tr>`
          : "<tr></tr>"
      )
      .join("\n");
    return `<table>\n<tbody>\n${body}\n</tbody>\n</table>\n`;
  };
}
