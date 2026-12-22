import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths: the same build runs on Pages, in a native shell and on itch.io (ARCHITECTURE §9)
  base: "./",
  build: { target: "es2023" },
});
