// Size budgets of ARCHITECTURE §12 that can be measured on dist/
const KB = 1024;
const MB = 1024 * KB;

const isStory = (path) => /^stories\/[^/]+\//.test(path);
// For link previews and the install dialog, never stored for offline play (lib/sw.mjs)
const isPicture = (path) => path.startsWith("pictures/");

// `group` puts a file under a name and adds up per name; null = not in this budget
const BUDGETS = [
  {
    name: "code (gzip)",
    limit: 550 * KB,
    measure: "gzip",
    group: (path) => (/\.(?:html|css|js)$/.test(path) ? "" : null),
  },
  {
    name: "program without stories",
    limit: 3 * MB,
    measure: "bytes",
    group: (path) => (isStory(path) || isPicture(path) ? null : ""),
  },
  {
    name: "story",
    limit: 15 * MB,
    measure: "bytes",
    group: (path) => (isStory(path) ? path.split("/")[1] : null),
  },
];

// files: [{ path, bytes, gzip }] → [{ name, size, limit, ok }]
export function checkBudgets(files) {
  return BUDGETS.flatMap(({ name, limit, measure, group }) => {
    const sums = new Map();
    for (const file of files) {
      const key = group(file.path);
      if (key !== null) sums.set(key, (sums.get(key) ?? 0) + file[measure]);
    }
    return [...sums].map(([key, size]) => ({
      name: key ? `${name} ${key}` : name,
      size,
      limit,
      ok: size <= limit,
    }));
  });
}
