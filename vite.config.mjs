import { defineConfig } from "vite";
import { storiesPlugin } from "./scripts/lib/stories.mjs";

export default defineConfig({
  // Relative paths: the same build runs on Pages, in a native shell and on itch.io (ARCHITECTURE §9)
  base: "./",
  // Phaser alone is about 1.4 MB before compression; the budget that counts is gzip (ARCHITECTURE §12)
  build: { target: "es2023", chunkSizeWarningLimit: 2000 },
  plugins: [storiesPlugin()],
});
