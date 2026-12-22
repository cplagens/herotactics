import { defineConfig } from "vite";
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

export default defineConfig({
  // Relative paths: the same build runs on Pages, in a native shell and on itch.io (ARCHITECTURE §9)
  base: "./",
  // Phaser alone is about 1.4 MB before compression; the budget that counts is gzip (ARCHITECTURE §12)
  build: { target: "es2023", chunkSizeWarningLimit: 2000 },
  plugins: [storiesPlugin(), policyPlugin],
});
