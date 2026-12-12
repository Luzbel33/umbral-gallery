import { test, expect } from "./browser.js";

test("the kinetic cover stays in sync with the gallery and can be paused", async ({
  page,
  isMobile,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (/Shader Error|WebGLProgram|Content Security Policy/i.test(e.text()))
      errors.push(e.text());
  });
  await page.goto("./?lang=es");
  const canvas = page.locator("#atlas.live canvas");
  await expect(canvas).toBeVisible({ timeout: 12000 });
  const motion = page.getByRole("button", { name: "Pausar animación" });
  await motion.click();
  await expect(page.locator("#motion")).toHaveAttribute("aria-pressed", "true");
  if (isMobile) {
    const rect = await canvas.boundingBox();
    const device = await page.context().newCDPSession(page);
    const swipe = (type, x) =>
      device.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x ? [{ x, y: rect.y + rect.height / 2, id: 0 }] : [],
      });
    await swipe("touchStart", 300);
    await swipe("touchMove", 208);
    await swipe("touchMove", 130);
    await swipe("touchEnd");
  } else {
    await page.locator("[data-show='0']").focus();
    await page.keyboard.press("ArrowRight");
  }
  await expect(page.locator("#hero-title")).toContainText("Frecuencia");
  await expect(page.locator("#hero-enter")).toHaveAttribute(
    "href",
    /frecuencia&modo=3d/,
  );
  await page.locator("[data-show='2']").click();
  await expect(page.locator("#hero-focus")).toBeVisible();
  await page.locator("#motion").click();
  await expect(page.locator("#motion")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.locator("#hero-detail").click();
  await expect(page.locator(".detail h1")).toHaveText("Materia orbital");
  await expect(page.locator("#atlas")).toHaveCount(0);
  await page.goBack();
  await expect(canvas).toBeVisible({ timeout: 12000 });
  await expect(page.locator("#hero-title")).toContainText("Materia");
  expect(errors).toEqual([]);
});

test("the static fallback supports all four exhibitions without WebGL", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.WebGL2RenderingContext = undefined;
  });
  await page.goto("./?lang=en");
  for (const id of ["estratos", "frecuencia", "orbital", "intervalos"]) {
    const poster = page.locator("#hero-image");
    await expect(poster).toHaveAttribute(
      "src",
      new RegExp("atlas-" + id + "\\.webp"),
    );
    await expect
      .poll(() => poster.evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(800);
    await expect(page.locator("#motion")).toBeHidden();
    await expect(page.locator("#atlas canvas")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    ).toBe(true);
    await page.getByRole("button", { name: "Next exhibition" }).click();
  }
  await page.locator("#hero-focus").click();
  await expect(page.locator(".zoom-stage img")).toBeVisible();
});
