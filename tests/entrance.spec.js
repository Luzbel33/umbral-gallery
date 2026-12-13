import { test, expect } from "./browser.js";
test("the lobby cover can be paused and entered solo without joining a group", async ({
  page,
  isMobile,
}) => {
  const errors = [],
    joins = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (/Shader Error|WebGLProgram|Content Security Policy/i.test(e.text()))
      errors.push(e.text());
  });
  await page.route("**/rpc/join_gallery_visit", (r) => {
    joins.push(true);
    return r.abort();
  });
  await page.goto("./?lang=es");
  await expect(page.locator("#foyer.live canvas")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator("#hero-title")).toHaveText("Patio común");
  const motion = page.locator("#motion");
  await motion.click();
  await expect(motion).toHaveAttribute("aria-pressed", "true");
  await motion.click();
  await expect(motion).toHaveAttribute("aria-pressed", "false");
  await page.locator("#solo").click();
  await expect(page.locator("#viewport canvas")).toBeVisible();
  if (!isMobile) await page.keyboard.press("Escape");
  await expect(page.locator("#visits")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.keyboard.press("m");
  await expect(page.locator(".location")).toContainText("Patio común");
  await page.locator("#destinations [href*=frecuencia]").click();
  await expect(page.locator(".walk-title")).toContainText("Frecuencia azul");
  await page.keyboard.press("Escape");
  await page.locator("#doors").click();
  await page.locator("#destinations [href*=patio]").click();
  await expect(page.locator(".walk-title")).toContainText("Patio común");
  expect(errors).toEqual([]);
  expect(joins).toEqual([]);
});
test("without WebGL, keep the poster, the directory and web exhibitions", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.WebGL2RenderingContext = undefined;
  });
  await page.goto("./?lang=en");
  await expect
    .poll(() => page.locator("#foyer img").evaluate((el) => el.naturalWidth))
    .toBeGreaterThan(800);
  await expect(page.locator("#motion")).toBeHidden();
  await expect(page.locator("#foyer canvas")).toHaveCount(0);
  await page.locator("#explore-link").click();
  await page.locator(".card-caption h3 a[href*=estratos]").click();
  await page.locator(".image-open").first().click();
  await expect(page.locator(".zoom-stage img")).toBeVisible();
});
test("reduced motion, keyboard navigation and workshop", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./?lang=es");
  await expect(page.locator("#motion")).toBeHidden();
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

test("visits survive capacity errors and group counts stay separate from the pulse", async ({
  page,
  isMobile,
}) => {
  let joins = 0;
  await page.route("**/rpc/gallery_pulse", (r) =>
    r.fulfill({ json: [30, 7, 2] }),
  );
  await page.route("**/rpc/join_gallery_visit", (r) =>
    r.fulfill({
      json:
        ++joins === 1 ? null : { ticket: "test", instance: 1, peer: "test" },
    }),
  );
  await page.route("**/rpc/gallery_updates", (r) =>
    r.fulfill({ json: { p: [], m: [], r: "ok" } }),
  );
  await page.route("**/rpc/leave_gallery_visit", (r) =>
    r.fulfill({ status: 204 }),
  );
  await page.goto("./?lang=es");
  await expect(page.locator("#pulse-count")).toHaveText("39");
  await page.locator("#hero-enter").click();
  await expect(page.locator("#toast")).toContainText("cupo social");
  if (!isMobile) await page.keyboard.press("Escape");
  await expect(page.locator("#visits")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.locator("#visits").click();
  await expect(page.locator("#visits output")).toHaveText("1");
  if (isMobile) await page.locator("#chat-toggle").click();
  await expect(page.locator("[data-count]")).toContainText("1 de 6");
  await page.locator("[data-dismiss]").click();
  await page.locator("#doors").click();
  await expect(page.locator(".group-notice")).toBeVisible();
  await page.locator("#destinations [href*=orbital]").click();
  await expect(page.locator("#visits")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  expect(joins).toBe(2);
});
test("registration validates, handles a conflict and displays a mock recovery code", async ({
  page,
}) => {
  let attempts = 0;
  await page.route("**/functions/v1/gallery-account", (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS")
      return route.fulfill({
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Headers": "*",
        },
      });
    return route.fulfill(
      ++attempts === 1
        ? { status: 409, json: { error: "taken" } }
        : { json: { backup: "a".repeat(32) } },
    );
  });
  await page.route("**/auth/v1/**", (route) =>
    route.fulfill({ status: 400, json: { code: "invalid_credentials" } }),
  );
  await page.goto("./?lang=es");
  await page.locator("#menu-toggle").click();
  await page.locator("#studio").click();
  const form = page.locator("#auth-form");
  await form.locator("[name=handle]").fill("!");
  await form.locator("[name=password]").fill("local-demo-123");
  await form.locator("[type=submit]").click();
  await expect(form.locator("[name=handle]")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(attempts).toBe(0);
  await form.locator("[name=handle]").fill("ejemplo");
  await form.locator("[type=submit]").click();
  await expect(form.locator(".form-status")).toContainText("en uso");
  await form.locator("[name=handle]").fill("otro_ejemplo");
  await form.locator("[type=submit]").click();
  await expect(page.locator(".backup-code")).toBeVisible();
  await page.locator("#account-done").click();
  await expect(page.locator("#panel-title")).toHaveText("Iniciar sesión");
});

test("tap a lobby panel to choose a room without entering it by accident", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "This gesture requires a touch viewport.");
  await page.goto("./?lang=es");
  await page.locator("#solo").tap();
  await expect(page.locator("#viewport canvas")).toBeVisible();
  const device = await page.context().newCDPSession(page);
  const press = (type, x) =>
    device.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x ? [{ x, y: 410, id: 0 }] : [],
    });
  await press("touchStart", 302);
  await press("touchMove", 198);
  await press("touchEnd", null);
  await page.touchscreen.tap(205, 399);
  await expect(page.locator(".selected-door")).toHaveAttribute(
    "href",
    /intervalos/,
  );
  await expect(page.locator(".location")).toContainText("Patio común");
  await page.locator(".selected-door").click();
  await expect(page.locator(".walk-title")).toContainText("Intervalos");
});
