#!/usr/bin/env node
// icons – app icons as PNG from public/icons/logo.svg. By hand after a change of the logo; the pictures are
// committed, so the build needs no browser. Needs an installed Chrome, Chromium or Edge (or CHROME_PATH).
//
// Usage:   npm run icons
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withPage } from "../lib/browser.mjs";
import { fail, helpFrom, repoRoot } from "../lib/cli.mjs";

// `full`: no round corners of our own, the system cuts its shape out
const ICONS = [
  { file: "icon-192.png", size: 192, full: false },
  { file: "icon-512.png", size: 512, full: false },
  { file: "icon-maskable-512.png", size: 512, full: true },
  { file: "apple-touch-icon.png", size: 180, full: true },
];

helpFrom(import.meta.url);
const folder = join(repoRoot, "public/icons");
const logo = readFileSync(join(folder, "logo.svg"), "utf8");
const square = logo.replace(' rx="96"', "");
if (square === logo) fail('logo.svg: background with rx="96" not found');

await withPage(async ({ send, evaluate }) => {
  await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const { file, size, full } of ICONS) {
    await send("Emulation.setDeviceMetricsOverride", {
      width: size,
      height: size,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const source = `data:image/svg+xml;base64,${Buffer.from(full ? square : logo).toString("base64")}`;
    await evaluate(`(async () => {
      const image = new Image(${size}, ${size});
      image.src = ${JSON.stringify(source)};
      image.style.display = "block";
      await image.decode();
      document.body.style.margin = 0;
      document.body.replaceChildren(image);
    })()`);
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    const png = Buffer.from(data, "base64");
    writeFileSync(join(folder, file), png);
    console.log(`✓ public/icons/${file} ${Math.ceil(png.length / 1024)} KB`);
  }
});
