import { projectUrl, publicKey } from "./config.js";
import { t } from "./i18n.js";
import { $, panel, dialog } from "./ui.js";
import { icon } from "./icons.js";

const palette = ["#ff8052", "#90cbff", "#c2edb1"];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// The three families of curves trace the paths of the three groups of visitors.
function portrait(canvas, counts, phase) {
  const ctx = canvas.getContext("2d"),
    { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(height * 0.39, height * 0.39);
  const total = counts.reduce((a, b) => a + b, 0);
  for (let g = 0; g < 3; g++) {
    const color = palette[g];
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.globalAlpha = counts[g] ? 0.36 : 0.095;
    const twist = phase + g * 2.094;
    for (let k = 0; k < 26; k++) {
      ctx.beginPath();
      ctx.ellipse(
        0.18 * Math.sin(twist),
        0.11 * Math.cos(twist),
        1.24 - k * 0.008,
        0.26 +
          0.18 * Math.sin(k * 0.11 + phase) +
          Math.min(0.28, counts[g] * 0.016),
        twist + k * 0.036,
        0,
        Math.PI * 2,
      );
      ctx.lineWidth = 0.004;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 16;
    ctx.shadowColor = color;
    for (let i = 0; i < counts[g]; i++) {
      const a = i * 2.4 + 3 * phase,
        angle = twist + (i % 26) * 0.036;
      const x = Math.cos(a) * (1.24 - (i % 26) * 0.008);
      const y =
        Math.sin(a) *
        (0.26 +
          0.18 * Math.sin((i % 26) * 0.11 + phase) +
          Math.min(0.28, counts[g] * 0.016));
      ctx.beginPath();
      ctx.arc(
        0.18 * Math.sin(twist) + x * Math.cos(angle) - y * Math.sin(angle),
        0.11 * Math.cos(twist) + x * Math.sin(angle) + y * Math.cos(angle),
        total > 80 ? 0.013 : 0.035,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

export function initPresence() {
  const button = $("#pulse"),
    ctx = $("canvas", button).getContext("2d");
  let counts = null,
    timer,
    pending = false,
    visitor,
    last = 0,
    frame,
    queued = false;
  function paint() {
    const total = counts?.reduce((a, b) => a + b, 0);
    $("#pulse-count").textContent = total ?? "";
    $("#pulse-count + span").textContent = counts
      ? t("en 90 s")
      : t("Actividad");
    button.title = t("Pulso de la galería");
    button.setAttribute(
      "aria-label",
      counts
        ? t("Navegadores activos en los últimos 90 segundos") + " · " + total
        : t("Pulso de la galería"),
    );
    ctx.clearRect(0, 0, 110, 58);
    ctx.strokeStyle = counts ? palette[0] : "#888";
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      for (let x = 0; x < 110; x++) {
        const arch = Math.sin((Math.PI * x) / 110);
        ctx.lineTo(
          x,
          29 +
            arch * (22 * Math.sin(0.068 * x + i * 0.21 + (total || 0) * 0.2)),
        );
      }
      ctx.stroke();
    }
    const legend = $("#pulse-legend");
    if (!legend) return;
    legend.innerHTML = counts
      ? [t("Vista web"), t("Salas 3D"), t("Patio")]
          .map(
            (label, i) =>
              `<div style="--dot:${palette[i]}"><strong>${counts[i]}</strong>${label}</div>`,
          )
          .join("")
      : t("Sin datos de presencia.");
    animate(performance.now());
  }
  function animate(time) {
    cancelAnimationFrame(frame);
    const canvas = $("#pulse-map");
    if (!dialog.open || !canvas || !counts) return;
    if (reduced.matches || time - last >= 50) {
      portrait(canvas, counts, reduced.matches ? 0.25 : time * 0.00014);
      last = time;
    }
    if (!reduced.matches) frame = requestAnimationFrame(animate);
  }
  async function refresh() {
    if (document.hidden) return;
    if (pending) {
      queued = true;
      return;
    }
    clearTimeout(timer);
    pending = true;
    try {
      const key = "umbral:presence",
        now = Date.now();
      try {
        const record = JSON.parse(localStorage.getItem(key));
        visitor =
          record?.until > now && /^[0-9a-f-]{36}$/.test(record.id)
            ? record.id
            : crypto.randomUUID();
        localStorage.setItem(
          key,
          JSON.stringify({ id: visitor, until: now + 90000 }),
        );
      } catch {
        visitor ??= crypto.randomUUID();
      }
      const url = new URL(location.href);
      const area =
        url.searchParams.get("sala") === "patio"
          ? "patio"
          : url.searchParams.get("modo") === "3d"
            ? "walk"
            : "web";
      const response = await fetch(projectUrl + "/rest/v1/rpc/gallery_pulse", {
        method: "POST",
        headers: { apikey: publicKey, "Content-Type": "application/json" },
        body: JSON.stringify({ visitor, area }),
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      counts =
        Array.isArray(data) &&
        data.length === 3 &&
        data.every((n) => Number.isInteger(n) && n >= 0 && n <= 4096)
          ? data
          : null;
    } catch {
      counts = null;
    } finally {
      pending = false;
      paint();
      timer = setTimeout(
        refresh,
        queued ? 1000 : $("#pulse-map") && dialog.open ? 14000 : 39000,
      );
      queued = false;
    }
  }
  button.onclick = () => {
    panel(
      t("Pulso de la galería"),
      `<canvas id="pulse-map" width="920" height="530" aria-hidden="true"></canvas>
      <div id="pulse-legend" role="status"></div><p>${t("Cada punto representa un navegador activo en los últimos 90 segundos. El grupo del patio muestra quién comparte tu visita.")}</p>
      <a data-nav class="primary" href="?sala=patio">${icon("users")}${t("Ir al patio")}${icon("arrow")}</a>`,
      "pulse-panel",
    );
    paint();
    void refresh();
  };
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) void refresh();
  });
  const routeChanged = () => {
    clearTimeout(timer);
    timer = setTimeout(refresh, counts ? 800 : 0);
  };
  paint();
  return routeChanged;
}
