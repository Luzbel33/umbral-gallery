import { t } from "./i18n.js";
import { exhibits } from "./catalog.js";
import { rooms } from "./public-gallery.js";
import { patio } from "./patio.js";
import { $, panel, esc, dialog } from "./ui.js";
import { icon } from "./icons.js";
export function directory(current, target, grouped) {
  panel(
    t("Cambiar de sala"),
    `<p class="location">${t("Estás en")} <strong>${esc(current.title)}</strong></p>${grouped ? `<p class="group-notice">${t("Si cambiás de sala, salís de este grupo. Los demás se quedan acá.")}</p>` : ""}<div id="destinations"></div><p id="dest-status" role="status"></p><button class="secondary" id="dest-more" hidden>${t("Ver más salas")}</button>`,
    "wayfinding",
  );
  const list = $("#destinations"),
    more = $("#dest-more"),
    status = $("#dest-status");
  let cursor = null;
  const append = (r) => {
    if (r.id !== current.id)
      list.insertAdjacentHTML(
        "beforeend",
        `<a data-nav class="destination ${target === r.id ? "selected-door" : ""}" href="?sala=${encodeURIComponent(r.id)}&amp;modo=3d">${r.cover ? `<img src="${esc(r.cover)}" alt="" loading="lazy">` : ""}<span>${esc(r.title)}<small>${r.id === "patio" ? t("Vestíbulo · Punto de encuentro") : esc(t(r.category)) + " · " + esc(r.artist)}</small></span>${icon("arrow", 16)}</a>`,
      );
  };
  [patio, ...exhibits]
    .sort((a, b) => Number(b.id === target) - Number(a.id === target))
    .forEach(append);
  if (target) list.querySelector(".selected-door")?.focus();
  async function load() {
    more.hidden = true;
    status.textContent = t("Buscando salas de artistas…");
    try {
      const rows = await rooms({ cursor });
      if (!list.isConnected || !dialog.open) return;
      rows.slice(0, 12).forEach(append);
      cursor = rows[11] || null;
      more.hidden = rows.length <= 12;
      status.textContent = "";
    } catch {
      status.textContent = t("No se pudieron cargar las salas de artistas.");
      more.textContent = t("Reintentar");
      more.hidden = false;
    }
  }
  more.onclick = load;
  void load();
}
