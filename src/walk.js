import { t } from "./i18n.js";
import { detachedMedia } from "./media-focus.js";
import { bindLook } from "./look.js";
import { bindJoystick } from "./joystick.js";
import * as T from "three";
import { lightDust } from "./atmosphere.js";
import { exhibition } from "./inaugural.js";
import { profile, credit } from "./profile.js";
import { furnish } from "./architecture.js";
import { courtyard } from "./courtyard.js";
import { icon } from "./icons.js";
import { $, esc, dialog, panel, toast, failure } from "./ui.js";
import "./walk.css";
export function enterWalk(
  room,
  { exit, openPiece, login, canEdit, openFiles, autoLook, autoGroup },
) {
  const main = $("#main");
  const economical =
    (navigator.deviceMemory || 8) <= 4 ||
    (navigator.hardwareConcurrency || 8) <= 4 ||
    !!navigator.connection?.saveData;
  const renderer = new T.WebGLRenderer({
    antialias: !economical,
    powerPreference: "high-performance",
  });
  document.body.classList.add("walking");
  main.innerHTML = `<section id="walk" aria-label="${t("Recorrido 3D de")} ${esc(room.title)}"><div id="viewport" tabindex="0" aria-label="${t("WASD o flechas")}"></div>
    <div class="walk-top"><button id="leave" class="hud-btn">${icon("back")} <span>${t("Modo web")}</span></button><div class="walk-title"><strong>${esc(room.title)}</strong><small>${esc(room.id === "patio" ? t("Vestíbulo") : t(room.category))}</small></div><button class="hud-btn" id="artist-card">${icon(room.id === "patio" ? "headphones" : "user")} <span>${t(room.id === "patio" ? "Música y créditos" : "Artista y redes")}</span></button><button class="hud-btn" id="visits" aria-pressed="false">${icon("users")} <output aria-live="polite"></output><span>${t("Caminar en compañía")}</span></button>
    ${room.music ? `<button class="hud-btn" id="sound" aria-label="${t("Activar música")}" aria-pressed="false">${icon("mute")} <span>${t("Música")}</span></button>` : ""}<button class="hud-btn" id="help" aria-label="${t("Controles de movimiento")}">${icon("help")}</button></div>
    <div class="walk-bottom">${canEdit ? `<button class="hud-btn" id="edit-installation">${icon("palette", 16)} ${t("Editar en 3D")}</button>` : ""}<div class="walk-hint">${icon("move", 15)} ${t("WASD o flechas")} <b>·</b> <span class="look-hint"></span><b>·</b> M ${t("Salas")}<span class="locked-group"></span></div><button id="free-look" class="hud-btn">${icon("scan")} <span>${t("Activar vista libre")}</span></button><button id="inspect" class="primary" hidden>${icon("eye")} ${t("Ver obra")}</button></div>
    <div class="touch-hint">${icon("move", 24)} ${t("Deslizá para mirar")}</div>
    <div class="aim" aria-hidden="true"><span></span></div>
    <div class="joystick" role="group" aria-label="${t("Joystick de movimiento")}"><span></span></div>
    </section>`;
  const state = new AbortController(),
    listen = (el, type, fn, opts = {}) =>
      el.addEventListener(type, fn, { ...opts, signal: state.signal });
  const view = $("#viewport");
  view.append(renderer.domElement);
  const maxRatio = Math.min(devicePixelRatio, economical ? 1.5 : 2);
  let scale = maxRatio,
    fullScale = maxRatio,
    restoreAt = 0;
  renderer.setPixelRatio(scale);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const camera = new T.PerspectiveCamera(62, 1, 0.08, 65);
  camera.position.set(-1.35, 1.65, 6.6);
  camera.rotation.order = "YXZ";
  camera.lookAt(0.05, 1.83, -0.8);
  if (room.id === "patio") {
    camera.position.set(2.2, 1.72, 8.05);
    camera.lookAt(0, 2.74, -1.0);
  }
  const scene = new T.Scene();
  scene.background = new T.Color(0xd9d1c0);
  scene.fog = new T.FogExp2(0xd9d1c0, 0.024);
  let live = true,
    editor = null,
    social = null,
    socialPending = false,
    music = null,
    near = null;
  let dirty = true;
  const invalidate = () => {
    dirty = true;
  };
  const drawnPosition = new T.Vector3(),
    drawnRotation = new T.Quaternion();
  const world =
      room.id === "patio"
        ? courtyard(scene, renderer, invalidate, economical)
        : room.curated
          ? exhibition(scene, renderer, camera, room, invalidate, economical)
          : furnish(scene, renderer, room, () => live, invalidate, economical),
    keys = new Set(),
    ray = new T.Raycaster(),
    point = new T.Vector2();
  const roomScale = world.scale || 1;
  if (world.scale) {
    camera.position.set(-1.55 * roomScale, 1.67, 1.95 * roomScale);
    camera.lookAt(-0.35 * roomScale, 1.93, -8.68 * roomScale);
  }
  if (room.demo) $("#visits").hidden = true;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let dust =
    !economical &&
    !reducedMotion.matches &&
    (room.curated || room.id === "patio")
      ? lightDust(scene, room.id)
      : null;
  let slowFrames = 0,
    previousRender = 0;
  if (world.ready) {
    const loading = document.createElement("div");
    loading.className = "scene-loading";
    loading.setAttribute("role", "status");
    loading.textContent = t("Abriendo sala…");
    view.after(loading);
    world.ready.then(
      () => loading.remove(),
      () => {
        if (live) {
          exit();
          toast(t("Se interrumpió el 3D. Podés seguir en modo web."));
        }
      },
    );
  }
  $("#artist-card").onclick = () => {
    const works = room.works.filter((w) => w.ready !== false);
    panel(
      t(room.id === "patio" ? "Música y créditos" : "Obras y contacto"),
      (room.id === "patio" ? credit(room.recording) : profile(room)) +
        (works.length
          ? `<section class="artist-index"><h3>${t("Obras en sala")}</h3>${works.map((w, i) => `<button class="destination" data-piece="${i}"><span>${esc(w.title)}</span>${icon("arrow", 16)}</button>`).join("")}</section>`
          : ""),
    );
  };
  const experience =
    room.id === "intervalos" ? document.createElement("button") : null;
  if (experience) {
    experience.className = "primary film-control";
    experience.setAttribute("aria-pressed", "false");
    experience.innerHTML = icon("video") + " " + t("Ver la proyección");
    $("#inspect").before(experience);
    experience.onclick = async () => {
      try {
        const playing = await world.toggleFilm();
        experience.setAttribute("aria-pressed", String(playing));
        experience.innerHTML =
          icon("video") +
          " " +
          t(playing ? "Pausar proyección" : "Ver la proyección");
      } catch (e) {
        toast(failure(e));
      }
    };
  }
  function present(work) {
    if (work.destination) return void changeRoom(work.destination);
    if (work.type === "video" && experience) {
      experience.click();
      return;
    }
    openPiece(work);
  }
  const doors = document.createElement("button");
  doors.className = "hud-btn";
  doors.id = "doors";
  doors.setAttribute("aria-label", t("Cambiar de sala"));
  doors.innerHTML = icon("compass") + `<span>${t("Salas")}</span>`;
  $("#help").before(doors);
  const changeRoom = async (target) => {
    look.release();
    if (!drawer.hidden) toggleChat(false);
    try {
      const { directory } = await import("./directory.js");
      if (live) directory(room, target, !!social);
    } catch (e) {
      toast(failure(e));
    }
  };
  doors.onclick = () => changeRoom();
  const chat = document.createElement("button");
  chat.className = "hud-btn";
  chat.id = "chat-toggle";
  chat.innerHTML = icon("chat") + `<span>${t("Charla")}</span><b hidden></b>`;
  chat.hidden = true;
  $("#help").before(chat);
  const actions = document.createElement("div");
  actions.className = "walk-actions";
  for (const button of [
    $("#visits"),
    chat,
    $("#sound"),
    $("#artist-card"),
    $("#help"),
  ])
    if (button) actions.append(button);
  $(".walk-top").append(actions);
  const drawer = document.createElement("aside");
  drawer.className = "chat-drawer";
  drawer.hidden = true;
  drawer.setAttribute("aria-label", t("Conversación del grupo"));
  drawer.innerHTML = `<button class="round" data-dismiss aria-label="${t("Cerrar")}">${icon("close", 16)}</button>
    <div class="conversation" id="walk-chat"></div>`;
  $("#walk").append(drawer);
  const host = $("#walk-chat"),
    badge = $("b", chat);
  host.addEventListener("focusin", () => {
    keys.clear();
    joystick.reset();
  });
  function toggleChat(open) {
    look.release();

    drawer.hidden = !open;
    host.classList.toggle("collapsed", !open);
    chat.setAttribute("aria-expanded", String(open));
    if (open) {
      badge.hidden = true;
      social?.seen();
    } else {
      social?.releaseMic();
      view.focus();
    }
  }
  chat.onclick = () => toggleChat(drawer.hidden);
  $("[data-dismiss]", drawer).onclick = () => toggleChat(false);
  host.addEventListener("messages", (e) => {
    badge.textContent = String(e.detail);
    badge.hidden = false;
    badge.setAttribute("aria-label", t("Mensajes nuevos") + " " + e.detail);
  });
  function endChat() {
    drawer.hidden = true;
    chat.hidden = true;
    chat.setAttribute("aria-expanded", "false");
    badge.hidden = true;
    host.replaceChildren();
  }
  const immersive = document.createElement("button");
  immersive.id = "immersive";
  immersive.className = "hud-btn";
  immersive.innerHTML = icon("eye");
  immersive.setAttribute("aria-label", t("Ocultar controles"));
  immersive.setAttribute("aria-pressed", "false");
  $("#walk").append(immersive);
  immersive.onclick = () => {
    const minimal = $("#walk").classList.toggle("minimal");
    if (minimal && !drawer.hidden) toggleChat(false);
    immersive.setAttribute(
      "aria-label",
      t(minimal ? "Ver controles" : "Ocultar controles"),
    );
    immersive.setAttribute("aria-pressed", String(minimal));
  };
  for (const button of $("#walk").querySelectorAll(".hud-btn")) {
    const name = button.getAttribute("aria-label") || button.textContent.trim();
    if (name) button.title = name;
  }
  let atDoor = false,
    nearDoor = "";
  const resize = () => {
    fullScale = scale = Math.min(
      maxRatio,
      Math.sqrt(
        (economical ? 1450000 : 4200000) /
          Math.max(1, view.clientWidth * view.clientHeight),
      ),
    );
    renderer.setPixelRatio(scale);
    renderer.setSize(view.clientWidth, view.clientHeight, false);
    camera.aspect = view.clientWidth / Math.max(view.clientHeight, 1);
    // Keep the main installation framed on narrow phones.
    camera.fov =
      60 +
      (room.id === "patio" ? 29 : 19) *
        T.MathUtils.clamp(1 - camera.aspect, 0, 0.7);
    camera.updateProjectionMatrix();
    editor?.fit();
    invalidate();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(view);
  resize();
  const canMove = (x, z) =>
    Math.abs(x) < 7.56 * roomScale &&
    Math.abs(z) < 8.5 * roomScale &&
    !world.blocks.some(
      ([xmin, xmax, zmin, zmax]) =>
        x > xmin && x < xmax && z > zmin && z < zmax,
    );
  let last = 0,
    frame = 0;
  const joystick = bindJoystick($(".joystick"), listen);
  const aim = $(".aim"),
    label = $("span", aim);
  let aimed = null;
  function targetAt(x, y) {
    point.set(x, y);
    const eye = editor?.camera || camera;
    eye.updateMatrixWorld();
    ray.setFromCamera(point, eye);
    const frames = world.targets
      .filter((t) => t.group.visible)
      .map((t) => t.frame);
    for (const frame of frames) frame.updateWorldMatrix(true, false);
    const hit = ray.intersectObjects(frames)[0];
    let object = hit?.object;
    while (object) {
      const target = world.targets.find((t) => t.frame === object);
      if (target) return target;
      object = object.parent;
    }
    return null;
  }
  function inspect() {
    const focused = look.locked() && targetAt(0, 0);
    if (atDoor) void changeRoom();
    else if (focused || near) present((focused || near).work);
  }
  const look = bindLook({
    view,
    listen,
    editing: () => !!editor,
    stop: () => {
      keys.clear();
      joystick.reset();
      invalidate();
    },
    closeChat: () => {
      if (!drawer.hidden) toggleChat(false);
    },
    pick(e) {
      if (look.locked()) {
        if (atDoor) void changeRoom();
        else {
          const target = targetAt(0, 0);
          if (target) present(target.work);
        }
        return;
      }
      const rect = view.getBoundingClientRect();
      const target = targetAt(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      );
      if (!target) return;
      if (editor) editor.select(target.work);
      else present(target.work);
    },
    turn(dx, dy, touch) {
      const gain = touch
        ? 2.55 /
          Math.max(315, Math.min(view.clientWidth, view.clientHeight, 600))
        : 0.0026;
      camera.rotation.y -= dx * gain;
      camera.rotation.x = T.MathUtils.clamp(
        camera.rotation.x - dy * gain * 0.8,
        -1.2,
        1.2,
      );
    },
  });
  listen(window, "resize", look.cancel);
  listen(window, "orientationchange", look.cancel);
  listen(window, "pagehide", () => {
    look.release();
    if (social) void toggleGroup();
  });
  const movement = [
    "KeyW",
    "KeyS",
    "KeyA",
    "KeyD",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
  ];
  listen(window, "keydown", (e) => {
    if (dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Escape" && !drawer.hidden) {
      toggleChat(false);
      return;
    }
    if (e.target.closest("input,textarea,select,[contenteditable]")) return;
    if (e.code === "KeyM" && !editor && !e.repeat) {
      e.preventDefault();
      void changeRoom();
      return;
    }
    if (e.code === "KeyH" && !editor && !e.repeat) immersive.click();
    if (e.code === "KeyT" && social && !editor && !e.repeat) {
      if ($("#walk").classList.contains("minimal")) immersive.click();
      e.preventDefault();
      toggleChat(true);
      $("input", host)?.focus();
      return;
    }
    if (editor) {
      if (
        e.code === "Escape" &&
        !editor.busy &&
        !e.target.matches("select,input")
      )
        closeEditor();
      return;
    }
    if (movement.includes(e.code)) {
      e.preventDefault();
      keys.add(e.code);
    }
    if (e.code === "KeyE" && !e.repeat) inspect();
  });
  listen(window, "keyup", (e) => keys.delete(e.code));

  const editButton = $("#edit-installation");
  function closeEditor() {
    editor?.dispose();
    editor = null;
    if (!canMove(camera.position.x, camera.position.z))
      camera.position.set(-1.55 * roomScale, 1.67, 1.95 * roomScale);
    editButton.focus();
    invalidate();
  }
  if (editButton)
    editButton.onclick = async () => {
      editButton.disabled = true;
      try {
        if (!drawer.hidden) toggleChat(false);
        look.release();
        const { editInstallation } = await import("./visual-studio.js");
        if (!live) return;

        editor = editInstallation({
          root: $("#walk"),
          view,
          room,
          world,
          invalidate,
          close: closeEditor,
          openFiles,
        });
        resize();
      } catch (e) {
        toast(failure(e));
      } finally {
        editButton.disabled = false;
      }
    };
  $("#inspect").onclick = inspect;
  $("#leave").onclick = exit;
  $("#help").onclick = () =>
    panel(
      t("Cómo recorrer la sala"),
      `<p>${t("En PC, hacé clic en la sala para mirar sin bordes. Esc libera el cursor. Con el cursor libre, arrastrá para girar. Caminá con WASD o las flechas. Apuntá al centro de una obra y hacé clic para abrirla. En el celular, usá el joystick izquierdo para caminar, arrastrá con el otro pulgar para mirar y tocá una obra para abrirla.")}</p><p>${t("M abre las salas. H oculta los controles. T abre el chat del grupo. E abre una obra o un acceso cercano.")}</p>`,
    );
  const joinButton = $("#visits");
  const count = $("output", joinButton);
  const lockedGroup = $(".locked-group");
  function setGroup(size) {
    lockedGroup.textContent = size ? " · " + t("Grupo") + " " + size : "";
    count.textContent = size || "";
    if (size)
      joinButton.setAttribute(
        "aria-label",
        t("Grupo") + " · " + size + " · " + t("Salir del grupo"),
      );
    else joinButton.setAttribute("aria-label", t("Reconectando…"));
  }
  async function toggleGroup(automatic = false) {
    if (socialPending) return;
    const b = $("#visits");
    if (social) {
      setGroup(null);
      social.dispose();
      social = null;
      endChat();
      invalidate();
      b.setAttribute("aria-pressed", "false");
      b.removeAttribute("aria-label");
      b.title = t("Caminar en compañía");
      $("span", b).textContent = t("Caminar en compañía");
      return;
    }
    socialPending = true;
    count.textContent = "…";
    b.disabled = true;
    try {
      const { joinVisitors } = await import("./social.js");
      if (!live) return;
      $("span", b).textContent = t("Conectando…");
      b.setAttribute("aria-pressed", "true");
      const session = await joinVisitors(
        room.id,
        scene,
        camera.position,
        () => camera.rotation.y,
        (size) => {
          if (!live) return;
          setGroup(size);
          $("span", b).textContent = size ? t("En grupo") : t("Reconectando…");
        },
        () => {
          if (!live) return;
          setGroup(null);
          social = null;
          endChat();
          invalidate();
          if (live) {
            b.setAttribute("aria-pressed", "false");
            b.removeAttribute("aria-label");
            b.title = t("Caminar en compañía");
            $("span", b).textContent = t("Volver a conectar");
          }
        },
        roomScale,
        canMove,
      );
      if (!live) session.dispose();
      else {
        social = session;
        chat.hidden = false;
        session.mount(host, login);
        b.title = t("Salir del grupo");
        b.setAttribute("aria-label", b.title);
        if (automatic) {
          host.classList.add("collapsed");
          chat.setAttribute("aria-expanded", "false");
        } else
          toggleChat(
            !matchMedia("(any-pointer:coarse), (max-width:750px)").matches,
          );
      }
    } catch (e) {
      if (!live) return;
      setGroup(null);
      b.setAttribute("aria-pressed", "false");
      b.removeAttribute("aria-label");
      b.title = t("Caminar en compañía");
      $("span", b).textContent = t("Caminar en compañía");
      toast(failure(e));
    } finally {
      socialPending = false;
      b.disabled = false;
    }
  }
  joinButton.onclick = () => toggleGroup();
  if (autoGroup && room.id === "patio") void toggleGroup(true);
  if ($("#sound"))
    $("#sound").onclick = async () => {
      const b = $("#sound");
      if (!music) {
        music = detachedMedia(new Audio(room.music));
        music.addEventListener("pause", () => {
          b.innerHTML = icon("mute") + `<span>${t("Música")}</span>`;
          b.setAttribute("aria-pressed", "false");
          b.removeAttribute("aria-label");
          b.title = t("Activar música");
          b.setAttribute("aria-label", b.title);
        });
        music.loop = true;
        music.volume = 0.48;
      }
      if (!music.paused) {
        music.pause();
        b.innerHTML = icon("mute") + `<span>${t("Música")}</span>`;
        b.setAttribute("aria-label", t("Activar música"));
        b.setAttribute("aria-pressed", "false");
        b.title = t("Activar música");
      } else
        try {
          if (!reducedMotion.matches) world.listen?.(music);
          await music.play();
          b.innerHTML = icon("volume") + `<span>${t("Música")}</span>`;
          b.title = t("Silenciar música");
          b.setAttribute("aria-label", b.title);
          b.setAttribute("aria-pressed", "true");
        } catch {
          toast(t("El navegador no pudo reproducir esta pista."));
        }
    };
  function draw(time) {
    const dt = Math.min((time - last) / 1000, 0.06);
    last = time;
    if (!dialog.open) {
      if (restoreAt && time >= restoreAt) {
        scale = fullScale;
        renderer.setPixelRatio(scale);
        restoreAt = slowFrames = 0;
        invalidate();
      }
      const f =
        Number(keys.has("KeyW") || keys.has("ArrowUp")) -
        Number(keys.has("KeyS") || keys.has("ArrowDown")) +
        joystick.axis.y;
      const s =
        Number(keys.has("KeyD")) - Number(keys.has("KeyA")) + joystick.axis.x;
      camera.rotation.y +=
        (Number(keys.has("ArrowLeft")) - Number(keys.has("ArrowRight"))) *
        dt *
        1.75;
      const speed = (dt * 3) / Math.max(1, Math.hypot(f, s)),
        a = camera.rotation.y,
        p = camera.position;
      const x = p.x + (s * Math.cos(a) - f * Math.sin(a)) * speed,
        z = p.z + (-f * Math.cos(a) - s * Math.sin(a)) * speed;
      if (canMove(x, p.z)) p.x = x;
      if (canMove(p.x, z)) p.z = z;
      const renderCamera = editor?.camera || camera;
      world.approach?.(renderCamera.position, renderCamera);
      near = null;
      let distance = 3.8 * 3.8;
      for (const target of world.targets) {
        const d = target.group.position.distanceToSquared(p);
        if (
          target.group.visible &&
          d < distance &&
          (target.group.position.x - p.x) * -Math.sin(a) +
            (target.group.position.z - p.z) * -Math.cos(a) >
            0
        ) {
          distance = d;
          near = target;
        }
      }
      const closeToDoor =
        world.portal.distanceTo(p) < 2.25 &&
        (world.portal.x - p.x) * -Math.sin(a) +
          (world.portal.z - p.z) * -Math.cos(a) >
          0;
      const nextDoor = near?.work.destination || "";
      if (closeToDoor !== atDoor || nearDoor !== nextDoor) {
        nearDoor = nextDoor;
        atDoor = closeToDoor;
        $("#inspect").innerHTML = atDoor
          ? icon("compass") + ` ${t("Cambiar sala")}`
          : nearDoor
            ? icon("compass") + " " + esc(near.work.title)
            : icon("eye") + ` ${t("Ver obra")}`;
      }
      $("#inspect").hidden =
        !atDoor && (!near || (near.work.type === "video" && !!experience));
      if (
        look.locked() &&
        (dirty ||
          !drawnPosition.equals(camera.position) ||
          !drawnRotation.equals(camera.quaternion))
      ) {
        const next = atDoor ? doors : targetAt(0, 0);
        if (next !== aimed) {
          aimed = next;
          aim.classList.toggle("active", !!aimed);
          label.textContent = atDoor
            ? t("Cambiar sala")
            : aimed?.work.title || "";
        }
      }
      const peersMoved = social?.tick(time, dt);
      const recordMoved =
        !reducedMotion.matches &&
        world.rotateRecord?.(music && !music.paused ? music.currentTime : null);
      const atmosphereMoved = !reducedMotion.matches && dust?.tick(time);
      if (
        recordMoved ||
        atmosphereMoved ||
        dirty ||
        peersMoved ||
        world.animating?.() ||
        !drawnPosition.equals(camera.position) ||
        !drawnRotation.equals(camera.quaternion)
      ) {
        // Measure contiguous moving frames, excluding idle intervals and tab suspension.
        const moving =
          !drawnPosition.equals(camera.position) ||
          !drawnRotation.equals(camera.quaternion);
        const elapsed = time - previousRender;
        if (moving && previousRender && elapsed < 250) {
          slowFrames =
            elapsed > 39 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
          if (slowFrames >= 12) {
            const next = Math.max(Math.min(scale, 0.6), scale * 0.78);
            if (next < scale) {
              scale = next;
              renderer.setPixelRatio(scale);
            }
            dust?.dispose();
            dust = null;
            slowFrames = 0;
          }
        }
        if (moving && scale < fullScale) restoreAt = time + 480;
        previousRender = moving ? time : 0;
        if (atmosphereMoved) world.waterTime?.(time);
        renderer.render(scene, renderCamera);
        drawnPosition.copy(camera.position);
        drawnRotation.copy(camera.quaternion);
        dirty = false;
      }
    } else {
      keys.clear();
      if (joystick.axis.x || joystick.axis.y) joystick.reset();
    }
    if (live && !document.hidden) frame = requestAnimationFrame(draw);
  }
  listen(document, "visibilitychange", () => {
    cancelAnimationFrame(frame);
    keys.clear();
    if (!document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
  });
  listen(renderer.domElement, "webglcontextlost", (e) => {
    e.preventDefault();
    exit();
    toast(t("Se interrumpió el 3D. Podés seguir en modo web."));
  });
  view.focus();
  if (
    autoLook &&
    navigator.userActivation?.isActive !== false &&
    matchMedia("(any-pointer: fine)").matches
  )
    look.capture();
  frame = requestAnimationFrame(draw);
  return () => {
    live = false;
    editor?.dispose();
    look.release();
    state.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    social?.dispose();
    music?.pause();
    dust?.dispose();
    world.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    document.body.classList.remove("walking");
  };
}
