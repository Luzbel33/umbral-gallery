// Render transparent fallback posters from the live Three.js scene.
// Run with GALLERY_TEST_URL set to a local development server.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";

const url = new URL(
  process.env.GALLERY_TEST_URL || "http://127.0.0.1:5186/umbral-gallery/",
);
if (!["localhost", "127.0.0.1"].includes(url.hostname))
  throw new Error("Use a local gallery.");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 1032, height: 860 },
    reducedMotion: "reduce",
  });
  await ctx.addInitScript(() => {
    Element.prototype.requestPointerLock = () =>
      Promise.reject(new Error("Pointer capture disabled"));
  });
  await ctx.route("**/rest/v1/**", (route) => route.abort());
  const page = await ctx.newPage();
  await page.goto(url.href);
  await page.locator("#atlas.live canvas").waitFor();
  for (const name of ["estratos", "frecuencia", "orbital", "intervalos"]) {
    const data = await page.evaluate(async (name) => {
      const canvas = document.querySelector("#atlas canvas");
      const button = document.querySelector(
        '[data-show="' +
          ["estratos", "frecuencia", "orbital", "intervalos"].indexOf(name) +
          '"]',
      );
      button.click();
      // Read in the same frame as the draw, before the compositor clears the buffer.
      return new Promise((resolve) =>
        requestAnimationFrame(() =>
          resolve(canvas.toDataURL("image/webp", 0.81)),
        ),
      );
    }, name);
    const bytes = Buffer.from(data.split(",")[1], "base64");
    if (bytes.length < 15000) throw new Error("Empty render for " + name);
    await writeFile(
      new URL("../public/art/atlas-" + name + ".webp", import.meta.url),
      bytes,
    );
  }
} finally {
  await browser.close();
}
