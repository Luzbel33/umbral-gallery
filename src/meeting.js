import { t } from "./i18n.js";
import { client } from "./backend.js";
import { failure, esc } from "./ui.js";
import { icon } from "./icons.js";
import { identity } from "./identity.js";
export async function joinMeeting(room, position, update, ended, retrying) {
  const { data: seat, error } = await client.rpc("join_gallery_visit", {
    room_key: room,
  });
  if (error) throw error;
  if (!seat)
    throw Error(
      t("Se completó el cupo social. Podés explorar y volver a intentar."),
    );
  const {
    data: { session },
  } = await client.auth.getSession();
  let closed = false,
    timer = null,
    after = 0,
    messages = [],
    peers = [],
    mount = null,
    voice = null,
    failures = 0,
    voiceLoading = false;
  let peerCount = null,
    revision = "",
    lastPose = "",
    lastActivity = Date.now();
  let talking = null,
    unread = 0,
    synced = false;
  function speaker(id) {
    talking = id;
    if (!mount) return;
    for (const el of mount.querySelectorAll("[data-peer]"))
      el.classList.toggle("speaking", el.dataset.peer === id);
  }
  function refresh() {
    if (!mount) return;
    mount.querySelector("[data-count]").textContent = failures
      ? t("Reconectando…")
      : peerCount === null
        ? t("Conectando…")
        : `${t("Grupo")} ${seat.instance} · ${peerCount} ${t("de 6")} ${t("(incluyéndote)")}`;
    const people = mount.querySelector("[data-people]");
    people.hidden = failures > 0;
    const roster = peers.map((p) => p.id).join(",");
    if (people.dataset.revision !== roster) {
      people.innerHTML = peers
        .map((peer) => {
          const { name, color } = identity(peer);
          return `<span data-peer="${esc(peer.id)}" style="--peer:${color}">${esc(name)}</span>`;
        })
        .join("");
      people.dataset.revision = roster;
      speaker(talking);
    }
    const log = mount.querySelector("[data-log]");
    const signature = after + "-" + messages.length;
    if (log.dataset.last !== signature) {
      const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 45;
      log.replaceChildren(
        ...messages.map((m) => {
          const item = document.createElement("p"),
            name = document.createElement("strong");
          name.textContent = m.nick;
          const stamp = document.createElement("time");
          stamp.textContent = new Date(m.created_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          });
          stamp.dateTime = m.created_at;
          const body = document.createElement("span");
          body.textContent = m.body;
          item.append(name, stamp, body);
          return item;
        }),
      );
      if (!messages.length)
        log.textContent = t("Todavía no hay mensajes en este grupo.");
      log.dataset.last = signature;
      if (follow) log.scrollTop = log.scrollHeight;
    }
  }
  async function poll() {
    if (closed) return;
    try {
      const p = position(),
        pose = [p.x, p.z, p.a].map((n) => Math.round(n * 20)).join(","),
        r = await client.rpc("gallery_updates", {
          lease: seat.ticket,
          px: Math.round(p.x * 20) / 20,
          pz: Math.round(p.z * 20) / 20,
          angle: Math.round((p.a % (2 * Math.PI)) * 20) / 20,
          since_id: after,
          known: revision,
        });
      if (closed) return;
      if (r.error) throw r.error;
      if (!r.data) {
        api.dispose();
        ended();
        return;
      }
      failures = 0;
      if (r.data.p) {
        revision = r.data.r;
        peers = r.data.p.map(([id, x, z, a, nick]) => ({ id, x, z, a, nick }));
        peerCount = peers.length + 1;
        update(peers, peerCount);
        lastActivity = Date.now();
      }
      if (pose !== lastPose) {
        lastPose = pose;
        lastActivity = Date.now();
      }
      if (r.data.m?.length) {
        if (synced && mount?.classList.contains("collapsed")) {
          unread = Math.min(40, unread + r.data.m.length);
          mount.dispatchEvent(new CustomEvent("messages", { detail: unread }));
        }
        messages = [...messages, ...r.data.m].slice(-40);
        after = messages.at(-1).id;
      }
      synced = true;
      messages = messages.filter(
        (m) => Date.parse(m.created_at) > Date.now() - 900000,
      );
      refresh();
    } catch {
      if (!closed) {
        failures++;
        revision = "";
        retrying?.();
        if (failures >= 4) {
          api.dispose();
          ended();
          return;
        }
        refresh();
      }
    } finally {
      if (!closed)
        timer = setTimeout(
          poll,
          (document.hidden
            ? 32000
            : failures
              ? Math.min(12000, 1600 * 2 ** failures)
              : mount && !mount.classList.contains("collapsed")
                ? 1800
                : peerCount === 1
                  ? 6000
                  : Date.now() - lastActivity < 6000
                    ? 1200
                    : 4000) *
            (1 + Math.random() * 0.22),
        );
    }
  }
  const api = {
    speaking: (id) => id === talking,
    seen() {
      unread = 0;
      const log = mount?.querySelector("[data-log]");
      if (log) log.scrollTop = log.scrollHeight;
    },
    peer: seat.peer,
    instance: seat.instance,
    mount(root, login) {
      voice?.dispose();
      voice = null;
      mount = root;
      root.innerHTML = `<div class="conversation-heading"><h3>${t("Conversación")}</h3><span data-count></span></div><div data-people></div><div class="chat-log" role="log" aria-live="polite" aria-label="${t("Mensajes del grupo")}" data-log></div>
  ${session ? `<form class="chat-form"><label class="sr-only" for="chat-message">${t("Mensaje")}</label><input id="chat-message" autocomplete="off" maxlength="400" required placeholder="${t("Escribí al grupo…")}"><button class="primary" aria-label="${t("Enviar")}">${icon("send")}</button></form><div class="voice-controls"><button class="secondary" aria-pressed="false" data-listen>${t("Activar voz")}</button><button class="secondary speak" data-talk disabled>${t("Mantené para hablar")}</button></div><small>${t("La voz se comparte con tu grupo mientras mantenés presionado. Los mensajes se ven durante 15 minutos.")}</small>` : `<p>${t("Podés leer como visitante.")} <button class="text-btn" data-login>${t("Ingresá para escribir y hablar.")}</button></p>`}
  <p data-feedback role="status" class="form-status"></p>`;
      refresh();
      if (!session) {
        root.querySelector("[data-login]").onclick = login;
        return;
      }
      const form = root.querySelector("form"),
        feedback = root.querySelector("[data-feedback]");
      form.onsubmit = async (e) => {
        e.preventDefault();
        const input = form.querySelector("input"),
          msg = input.value.trim();
        if (!msg || form.querySelector("button").disabled) return;
        const btn = form.querySelector("button");
        btn.disabled = true;
        try {
          const r = await client.rpc("gallery_say", {
            lease: seat.ticket,
            message: msg,
          });
          if (r.error) throw r.error;
          if (input.value.trim() === msg) input.value = "";
          input.focus();
          feedback.textContent = "";
        } catch (e) {
          feedback.textContent = failure(e);
        } finally {
          btn.disabled = false;
        }
      };
      const listen = root.querySelector("[data-listen]");
      listen.onclick = async () => {
        if (voiceLoading) return;
        if (voice) {
          voice.dispose();
          voice = null;
          listen.textContent = t("Activar voz");
          listen.setAttribute("aria-pressed", "false");
          feedback.textContent = "";
          speaker(null);
          return;
        }
        voiceLoading = true;
        listen.disabled = true;
        try {
          const { connectVoice } = await import("./voice.js");
          if (closed || !root.isConnected) return;
          const v = await connectVoice(seat, root, speaker, () => {
            voice = null;
            listen.textContent = t("Activar voz");
            listen.setAttribute("aria-pressed", "false");
            feedback.textContent = t("El canal de voz no está disponible.");
          });
          if (closed || root !== mount || !root.isConnected) v.dispose();
          else {
            voice = v;
            listen.textContent = t("Silenciar voz");
            listen.setAttribute("aria-pressed", "true");
            feedback.textContent = t(
              "Voz conectada. El micrófono está apagado.",
            );
          }
        } catch (e) {
          feedback.textContent = failure(e);
        } finally {
          voiceLoading = false;
          listen.disabled = false;
        }
      };
    },
    releaseMic() {
      voice?.release();
    },
    unmount() {
      mount = null;
      voice?.dispose();
      voice = null;
    },
    dispose() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      api.unmount();
      void Promise.resolve(
        client.rpc("leave_gallery_visit", { lease: seat.ticket }),
      ).catch(() => {});
    },
  };
  void poll();
  return api;
}
