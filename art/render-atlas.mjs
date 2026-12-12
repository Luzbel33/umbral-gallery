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
    viewport: { width: 1500, height: 1000 },
    reducedMotion: "reduce",
  });
  await ctx.addInitScript(() => {
    Element.prototype.requestPointerLock = () =>
      Promise.reject(new Error("Pointer capture disabled"));
  });
  await ctx.route("**/rest/v1/**", (route) => route.abort());
  const page = await ctx.newPage();
  await page.goto(url.href);
  await page.waitForLoadState("networkidle");
  for (const mode of ["object", "atlas"]) {
    if (mode === "atlas") await page.locator("#morph").click();
    await page.locator("#atlas.live canvas").waitFor();
    for (const [index, name] of [
      "estratos",
      "frecuencia",
      "orbital",
      "intervalos",
    ].entries()) {
      const data = await page.evaluate(
        ({ index, mode }) => {
          const canvas = document.querySelector("#atlas canvas");
          document.querySelector('[data-show="' + index + '"]').click();
          // Read before the compositor clears the drawing buffer.
          return new Promise((resolve) =>
            requestAnimationFrame(() => {
              resolve(
                canvas.toDataURL("image/webp", mode === "object" ? 0.92 : 0.81),
              );
            }),
          );
        },
        { index, mode },
      );
      const bytes = Buffer.from(data.split(",")[1], "base64");
      if (bytes.length < 6000) throw new Error("Empty render for " + name);
      await writeFile(
        new URL(
          "../public/art/" + mode + "-" + name + ".webp",
          import.meta.url,
        ),
        bytes,
      );
    }
  }
} finally {
  await browser.close();
}
