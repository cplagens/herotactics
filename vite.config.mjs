import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import { DRAWN, WORLDS } from "./scripts/lib/modes.mjs";
import { phaserPlugin } from "./scripts/lib/phaser.mjs";
import { storiesPlugin } from "./scripts/lib/stories.mjs";

// No third parties and no inline code (ARCHITECTURE §14). Phaser makes its built-in textures from data: and
// loads images as blob:. GitHub Pages sends no headers of ours, so it is a tag. Not in dev: Vite injects styles.
const POLICY = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

const policyPlugin = {
  name: "herotactics-policy",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: { "http-equiv": "Content-Security-Policy", content: POLICY },
      injectTo: "head-prepend",
    },
  ],
};

const { version } = JSON.parse(readFileSync(new URL("package.json", import.meta.url), "utf8"));

export default defineConfig(({ command }) => ({
  define: {
    "import.meta.env.RELEASE": JSON.stringify(version),
    "import.meta.env.WORLDS": JSON.stringify(WORLDS),
    // The dev server has every story of the repository
    "import.meta.env.DRAWN": JSON.stringify(DRAWN || command === "serve"),
  },
  // Relative paths: the same build runs on Pages, in a native shell and on itch.io (ARCHITECTURE §9)
  base: "./",
  // Phaser alone is about 0.9 MB before compression; the budget that counts is gzip (ARCHITECTURE §12)
  build: { target: "es2023", chunkSizeWarningLimit: 1000 },
  plugins: [phaserPlugin(), storiesPlugin(), policyPlugin],
}));
