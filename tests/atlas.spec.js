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
      new RegExp("object-" + id + "\\.webp"),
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

test("the alternate sculpture, room index and workshop are reachable", async ({
  page,
  isMobile,
}) => {
  await page.goto("./?lang=es");
  await expect(page.locator("#atlas.live canvas")).toBeVisible({
    timeout: 12000,
  });
  await page.locator("#morph").click();
  await expect(page.locator(".hero")).toHaveClass(/butterfly/);
  await expect(page.locator("#hero-image")).toHaveAttribute(
    "src",
    /atlas-estratos/,
  );
  await expect(page.locator("#atlas.live canvas")).toHaveCount(1);
  await page.locator("#menu-toggle").click();
  await expect(page.locator("#signin")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu-toggle")).toBeFocused();
  await page.locator("#explore-link").click();
  await expect(page.locator("#catalog-title")).toBeInViewport();
  if (!isMobile) {
    const room = page.locator(".card-caption h3 a").nth(1);
    await room.focus();
    await expect(page.locator(".room-preview")).toHaveAttribute(
      "href",
      /frecuencia/,
    );
  }
  await page.locator(".offer [data-demo]").click();
  await expect(page.locator("#panel")).toBeVisible();
});

test("menu opens login without submitting credentials", async ({ page }) => {
  await page.goto("./?lang=es");
  await page.locator("#menu-toggle").click();
  await page.locator("#signin").click();
  await expect(page.locator("#auth-form [name=handle]")).toBeVisible();
  await expect(page.locator("#site-menu")).toBeHidden();
});
