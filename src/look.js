import { t } from "./i18n.js";
import { $, dialog, toast } from "./ui.js";

// Only relative mouse input turns the camera in free look. With the cursor
// available for navigation, dragging is a deliberate alternate control.
export function bindLook({
  view,
  listen,
  turn,
  pick,
  editing,
  stop,
  closeChat,
}) {
  const walk = view.parentElement,
    lock = $("#free-look"),
    hint = $(".look-hint"),
    touchHint = $(".touch-hint"),
    canLock = typeof view.requestPointerLock === "function";
  let drag = null,
    pending = false,
    fallback = !canLock,
    requested = false;
  const locked = () => document.pointerLockElement === view;

  function update() {
    walk.classList.toggle("locked", locked());
    lock.hidden = !canLock || locked();
    hint.textContent = t(
      locked()
        ? "Esc para usar el cursor"
        : fallback
          ? "Arrastrá para mirar"
          : "Clic para mirar",
    );
    lock.querySelector("span").textContent = t(
      fallback ? "Reintentar vista libre" : "Activar vista libre",
    );
    lock.title = lock.textContent.trim();
  }
  function cancel() {
    if (drag && view.hasPointerCapture(drag.id))
      view.releasePointerCapture(drag.id);
    drag = null;
    walk.classList.remove("turning");
    stop();
  }
  function release() {
    requested = false;
    cancel();
    if (locked()) document.exitPointerLock();
  }
  function refused() {
    if (!pending) return;
    pending = false;
    fallback = true;
    update();
    if (requested)
      toast(
        t(
          "Vista libre no disponible. Arrastrá para mirar y hacé clic en una obra para abrirla.",
        ),
      );
    requested = false;
  }
  function capture() {
    if (
      !canLock ||
      pending ||
      locked() ||
      editing() ||
      dialog.open ||
      document.hidden
    )
      return;
    closeChat();
    view.focus({ preventScroll: true });
    pending = requested = true;
    try {
      // Older browsers only signal success or denial with document events.
      view.requestPointerLock()?.catch(refused);
    } catch {
      refused();
    }
  }
  listen(document, "pointerlockchange", () => {
    pending = false;
    cancel();
    if (locked()) {
      if (!requested || editing() || dialog.open || document.hidden)
        return release();
      fallback = false;
    } else requested = false;
    update();
  });
  listen(document, "pointerlockerror", refused);
  listen(window, "blur", release);
  listen(document, "visibilitychange", () => {
    if (document.hidden) release();
  });
  listen(window, "keydown", (e) => {
    if (locked() && (e.key === "Tab" || e.key === "Escape")) release();
  });
  listen(document, "mousemove", (e) => {
    if (locked() && !editing() && !dialog.open)
      turn(e.movementX, e.movementY, false);
  });
  listen(view, "pointerdown", (e) => {
    if (e.button !== 0 || drag || dialog.open || e.target.closest("button"))
      return;
    view.focus({ preventScroll: true });
    const mouse = e.pointerType === "mouse";
    if (!locked()) view.setPointerCapture(e.pointerId);
    if (!mouse) touchHint.hidden = true;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, mouse, moved: false };
  });
  listen(view, "pointermove", (e) => {
    if (drag?.id !== e.pointerId || locked() || dialog.open) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < (drag.mouse ? 4 : 7)) return;
    drag.moved = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (editing()) return;
    walk.classList.add("turning");
    turn(dx, dy, !drag.mouse);
  });
  listen(view, "pointerup", (e) => {
    if (drag?.id !== e.pointerId || e.button !== 0) return;
    const { mouse, moved } = drag;
    drag = null;
    walk.classList.remove("turning");
    if (moved || dialog.open) return;
    if (mouse && !locked() && !editing() && !fallback) capture();
    else pick(e);
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    listen(view, type, (e) => {
      if (drag?.id === e.pointerId) {
        drag = null;
        walk.classList.remove("turning");
      }
    });
  }
  lock.onclick = capture;
  update();
  return { capture, release, locked, cancel };
}
