// Markdown helpers (pure): heading outline and section extraction.
// Used by agent/md-outline.mjs and agent/md-section.mjs to read big docs piece by piece.

// Headings outside fenced code blocks: [{ line (1-based), level, text }]
export function outline(text) {
  const headings = [];
  let fence = null;
  text.split("\n").forEach((raw, i) => {
    const fenceMark = raw.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (fenceMark) {
      if (fence === null) fence = fenceMark[0];
      else if (fenceMark[0] === fence) fence = null;
      return;
    }
    if (fence) return;
    const m = raw.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (m) headings.push({ line: i + 1, level: m[1].length, text: m[2] });
  });
  return headings;
}

// The section whose heading starts with (else contains) query, case-insensitive.
// "5.4" finds "### 5.4 Design pack". Returns { line, endLine, level, text, body } or null.
export function section(text, query) {
  const lines = text.split("\n");
  const headings = outline(text);
  const q = query.trim().toLowerCase();
  const start =
    headings.find((h) => h.text.toLowerCase().startsWith(q)) ??
    headings.find((h) => h.text.toLowerCase().includes(q));
  if (!start) return null;
  const next = headings.find((h) => h.line > start.line && h.level <= start.level);
  const endLine = next ? next.line - 1 : lines.length;
  const body = lines
    .slice(start.line - 1, endLine)
    .join("\n")
    .trimEnd();
  return { ...start, endLine, body };
}
