import { test as base, expect } from "@playwright/test";

// Never let background automation capture or confine the desktop cursor.
export async function isolatePointer(context) {
  // Keep synthetic visitors out of the public presence counter.
  await context.route("**/rest/v1/rpc/gallery_pulse", (route) =>
    route.fulfill({ json: [1, 0, 0] }),
  );
  await context.addInitScript(() => {
    let target = null;
    function change(next) {
      if (target === next) return;
      target = next;
      setTimeout(
        () => document.dispatchEvent(new Event("pointerlockchange")),
        0,
      );
    }
    Object.defineProperty(document, "pointerLockElement", {
      get: () => target,
    });
    Element.prototype.requestPointerLock = async function () {
      change(this);
    };
    document.exitPointerLock = () => change(null);
    window.addEventListener("blur", () => change(null));
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape") change(null);
      },
      true,
    );
  });
}
export const test = base.extend({
  context: async ({ context }, use) => {
    await isolatePointer(context);
    await use(context);
  },
});
export { expect };
