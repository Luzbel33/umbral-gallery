import { t } from "./i18n.js";
import { icon } from "./icons.js";
import { $, dialog, esc } from "./ui.js";

export function showImage(host, work, signal) {
  dialog.classList.add("image-viewer");
  host.innerHTML = `<div class="zoom-stage" tabindex="0" aria-label="${esc(work.title)}">
    <img draggable="false" alt="${esc(work.title)}">
    <span role="status">${t("Abriendo")}…</span></div>
    <div class="zoom-tools">
      <button class="round" aria-label="${t("Alejar")}">${icon("zoomOut")}</button>
      <button aria-label="${t("Ajustar imagen")}">100%</button>
      <button class="round" aria-label="${t("Acercar")}">${icon("zoomIn")}</button>
    </div>`;
  const stage = $(".zoom-stage", host),
    image = $("img", stage);
  const [less, reset, more] = host.querySelectorAll("button");
  const pointers = new Map();
  let x = 0,
    y = 0,
    zoom = 1;
  function paint() {
    const maxX = Math.max(
      0,
      (image.offsetWidth * zoom - stage.clientWidth) / 2,
    );
    const maxY = Math.max(
      0,
      (image.offsetHeight * zoom - stage.clientHeight) / 2,
    );
    x = Math.max(-maxX, Math.min(maxX, x));
    y = Math.max(-maxY, Math.min(maxY, y));
    image.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
    reset.textContent = Math.round(zoom * 100) + "%";
    less.disabled = zoom <= 1;
    more.disabled = zoom >= 6;
    stage.classList.toggle("magnified", zoom > 1);
  }
  function scale(next, center) {
    next = Math.max(1, Math.min(6, next));
    const rect = stage.getBoundingClientRect();
    const cx = center ? center.clientX - rect.left - rect.width / 2 : 0;
    const cy = center ? center.clientY - rect.top - rect.height / 2 : 0;
    x = cx - ((cx - x) * next) / zoom;
    y = cy - ((cy - y) * next) / zoom;
    zoom = next;
    paint();
  }
  more.onclick = () => scale(zoom * 1.5);
  less.onclick = () => scale(zoom / 1.5);
  reset.onclick = () => scale(1);
  stage.ondblclick = (e) => scale(zoom === 1 ? 2.5 : 1, e);
  stage.onwheel = (e) => {
    e.preventDefault();
    scale(zoom * Math.exp(-0.0016 * e.deltaY), e);
  };
  stage.onpointerdown = (e) => {
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  };
  stage.onpointermove = (e) => {
    const prior = pointers.get(e.pointerId);
    if (!prior) return;
    pointers.set(e.pointerId, e);
    const other = Array.from(pointers.values()).find(
      (p) => p.pointerId !== e.pointerId,
    );
    if (other) {
      const distance = (p) =>
        Math.hypot(other.clientX - p.clientX, other.clientY - p.clientY);
      scale((zoom * distance(e)) / Math.max(1, distance(prior)), other);
    } else {
      x += e.clientX - prior.clientX;
      y += e.clientY - prior.clientY;
      paint();
    }
  };
  stage.onlostpointercapture = (e) => pointers.delete(e.pointerId);
  dialog.addEventListener(
    "keydown",
    (e) => {
      if (["+", "=", "-", "0"].includes(e.key)) {
        e.preventDefault();
        scale(e.key === "0" ? 1 : zoom * (e.key === "-" ? 1 / 1.5 : 1.5));
      }
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        x +=
          (Number(e.key === "ArrowLeft") - Number(e.key === "ArrowRight")) * 52;
        y += (Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown")) * 52;
        paint();
      }
    },
    { signal },
  );
  const resize = new ResizeObserver(paint);
  resize.observe(stage);
  signal.addEventListener("abort", () => resize.disconnect(), { once: true });
  image.onload = () => {
    $("span", stage).hidden = true;
    paint();
  };
  image.onerror = () => {
    $("span", stage).textContent = t("No se pudo cargar la imagen.");
  };
  image.src = work.url;
}
