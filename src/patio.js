import { t } from "./i18n.js";
import { $, esc, failure } from "./ui.js";
import { icon } from "./icons.js";
import { credit } from "./profile.js";
import { art, recordings } from "./catalog.js";
export const patio = {
  id: "patio",
  title: t("Patio común"),
  artist: t("Comunidad Umbral"),
  category: "Encuentro",
  description: t(
    "Encontrate con otros visitantes o recorré las salas a tu ritmo. No necesitás una cuenta.",
  ),
  cover: art("atrium.webp"),
  works: [],
  music: recordings.six.url,
  recording: recordings.six,
  wall_color: "#bfae96",
  finish: "Piedra",
};
export async function showPatio(walk, login, user, isCurrent) {
  $("#main").innerHTML =
    `<a data-nav href="./#salas" class="crumb">${icon("back", 16)} ${t("Explorar salas")}</a><section class="patio-layout"><div class="patio-cover"><img src="${esc(patio.cover)}" alt="${t("Instalación de laca y latón sobre un espejo de agua")}"><div><p class="kicker"><i></i> ${t("Vestíbulo de la galería")}</p><h1>${t("Patio común")}<span>.</span></h1><div class="patio-actions"><a class="primary" data-nav data-group href="?sala=patio&amp;modo=3d">${icon("users")} ${t("Entrar en grupo")}</a><button class="secondary" id="patio-walk">${icon("walk")} ${t("Recorrer a solas")}</button></div><p>${t("En grupo se ven tu alias y tu posición en el patio.")}</p></div></div><section id="patio-chat" class="conversation"><h2>${t("Chat sin 3D")}</h2><p>${t("Entrá a un grupo de hasta seis personas. Podés leer como visitante o ingresar a tu cuenta para escribir y usar la voz.")}</p><button class="primary" id="join-patio">${icon("users")} ${t("Entrar al grupo")}</button><p role="status" class="form-status"></p></section><section class="patio-music"><h2>${t("Escuchar en el patio")}</h2>${credit(patio.recording)}<audio controls loop preload="none" src="${esc(patio.music)}" aria-label="Cylinder Six · Chris Zabriskie"></audio></section></section>`;
  $("#patio-walk").onclick = walk;
  let meeting = null,
    closed = false;
  let join = $("#join-patio"),
    host = $("#patio-chat");
  const welcome = host.innerHTML;
  function reset() {
    meeting?.dispose();
    meeting = null;
    host.innerHTML = welcome;
    join = $("#join-patio");
    join.onclick = connect;
  }
  join.onclick = connect;
  async function connect() {
    join.disabled = true;
    try {
      const { joinMeeting } = await import("./meeting.js");
      const m = await joinMeeting(
        "patio",
        () => ({ x: 0, z: 6.6, a: 0 }),
        () => {},
        () => {
          if (isCurrent()) {
            reset();
            host.querySelector("[role=status]").textContent = t(
              "La visita venció. Volvé a entrar al patio.",
            );
          }
        },
      );
      if (closed || !isCurrent()) {
        m.dispose();
        return;
      }
      meeting = m;
      m.mount(host, login);
      const leave = document.createElement("button");
      leave.className = "text-btn";
      leave.textContent = t("Salir del grupo");
      leave.onclick = reset;
      host.append(leave);
    } catch (e) {
      host.querySelector("[role=status]").textContent = failure(e);
      join.disabled = false;
    }
  }
  return () => {
    closed = true;
    meeting?.dispose();
  };
}
