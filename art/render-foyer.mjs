// Render the same view for reduced-data clients without requiring a GPU at runtime.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
const url = new URL(
  process.env.GALLERY_TEST_URL || "http://127.0.0.1:5182/umbral-gallery/",
);
if (!["localhost", "127.0.0.1"].includes(url.hostname))
  throw Error("Use a local gallery.");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
});
try {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  await ctx.addInitScript(() => {
    Element.prototype.requestPointerLock = undefined;
  });
  await ctx.route("**/rest/v1/**", (route) => route.abort());
  await ctx.route("**/art/atrium*.webp", (route) =>
    route.fulfill({ status: 204 }),
  );
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  page.setDefaultTimeout(14000);
  await page.goto(url.href);
  await page.locator("#foyer.live canvas").waitFor();
  await page.waitForLoadState("networkidle");
  for (const [name, width, height] of [
    ["atrium", 1840, 1060],
    ["atrium-portrait", 904, 1600],
  ]) {
    await page.addStyleTag({
      content: "#foyer{width:" + width + "px;height:" + height + "px}",
    });
    await page.waitForTimeout(800);
    const data = await page.evaluate(
      () =>
        new Promise((resolve) => {
          // A resize renders one frame with the correct aspect ratio before readback.
          const host = document.querySelector("#foyer");
          const canvas = host.querySelector("canvas");
          const observer = new ResizeObserver(() => {
            observer.disconnect();
            requestAnimationFrame(() =>
              resolve(canvas.toDataURL("image/webp", 0.94)),
            );
          });
          observer.observe(host);
          host.style.width = host.clientWidth - 1 + "px";
        }),
    );
    const buffer = Buffer.from(data.split(",")[1], "base64");
    if (buffer.length < 16000) throw Error("Empty poster");
    await writeFile(
      new URL("../public/art/" + name + ".webp", import.meta.url),
      buffer,
    );
    console.log(name, buffer.length);
  }
} finally {
  await browser.close();
}
