import { test, expect } from "@playwright/test";

test("the prints use their full-resolution files on the wall and support close inspection", async ({
  page,
}) => {
  const sources = new Set();
  page.on("response", (response) => {
    if (response.ok() && response.url().includes("/art/earth-"))
      sources.add(response.url().split("/").pop());
  });
  await page.goto("./?sala=estratos&modo=3d&lang=es");
  await expect(page.locator("#viewport canvas")).toBeVisible();
  await expect
    .poll(() => [...sources])
    .toEqual(
      expect.arrayContaining([
        "earth-andes_0.webp",
        "earth-sabotage.webp",
        "earth-parana_delta_0.webp",
      ]),
    );
  await page.locator("#artist-card").click();
  await page.locator(".artist-index [data-piece='0']").click();
  await expect
    .poll(() =>
      page.locator(".zoom-stage img").evaluate((el) => el.naturalWidth),
    )
    .toBe(1374);
  await page.getByRole("button", { name: "Acercar", exact: true }).click();
  await expect(page.locator(".zoom-stage")).toHaveClass(/magnified/);
  await page.keyboard.press("0");
  await expect(page.locator(".zoom-stage")).not.toHaveClass(/magnified/);
  await page.keyboard.press("Escape");
  await page.locator("#immersive").click();
  await expect(page.locator(".walk-top")).toBeHidden();
  await page.locator("#immersive").click();
  await expect(page.locator("#leave")).toBeVisible();
});

test("the live artwork reports aggregate presence and opens the courtyard", async ({
  page,
}) => {
  let visitor,
    same = true;
  await page.route("**/rest/v1/rpc/gallery_pulse", (route) => {
    const body = route.request().postDataJSON();
    visitor ??= body.visitor;
    same &&= body.visitor === visitor;
    return route.fulfill({ json: [4, 2, 1] });
  });
  await page.goto("./?lang=es");
  await expect(page.locator("#pulse-count")).toHaveText("7");
  await page.locator("#pulse").click();
  await expect(page.locator("#pulse-legend strong")).toHaveText([
    "4",
    "2",
    "1",
  ]);
  await page.locator(".pulse-panel a").click();
  await expect(page.locator("#join-patio")).toBeVisible();
  await page.reload();
  await expect(page.locator("#pulse-count")).toHaveText("7");
  expect(same).toBe(true);
});

test("a group can chat without freezing the tour and member names stay text", async ({
  page,
  isMobile,
}) => {
  const updates = [];
  await page.route("**/rest/v1/rpc/*", (route) => {
    const method = route.request().url().split("/").pop();
    if (method === "gallery_updates") {
      updates.push(route.request().postDataJSON());
      return route.fulfill({
        json: {
          p: [["af8501", 1, -3, 0, "<em>Sol</em>"]],
          r: "abc",
          m:
            updates.length === 1
              ? [
                  {
                    id: 1,
                    nick: "Sol",
                    created_at: new Date().toISOString(),
                    body: "<b>Hola</b>",
                  },
                ]
              : [],
        },
      });
    }
    if (method === "join_gallery_visit")
      return route.fulfill({
        json: { ticket: "test", instance: 1, peer: "abc" },
      });
    return route.fulfill({ json: null });
  });
  await page.goto("./?sala=estratos&modo=3d&lang=es");
  await page.locator("#visits").click();
  if (isMobile) await page.locator("#chat-toggle").click();
  await expect(page.locator("[data-peer]")).toHaveText("<em>Sol</em>");
  await expect(page.locator("[data-log]")).toContainText("<b>Hola</b>");
  await expect(page.locator("[data-log] b, [data-peer] em")).toHaveCount(0);
  await page.keyboard.down("w");
  await expect
    .poll(() => updates.some((p) => p.pz < updates[0].pz - 0.12), {
      timeout: 10000,
    })
    .toBe(true);
  await page.keyboard.up("w");
  await page.keyboard.press("Escape");
  await expect(page.locator(".chat-drawer")).toBeHidden();
  await page.locator("#visits").click();
  await expect(page.locator("#chat-toggle")).toBeHidden();
});
