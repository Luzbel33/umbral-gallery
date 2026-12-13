import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { fitOut } from "./scenography.js";
import { art } from "./catalog.js";
import { sculpture } from "./architecture.js";
import { readBounded } from "./formats.js";

import { detachedMedia } from "./media-focus.js";
import { wallLabel } from "./wall-label.js";
const settings = {
  frecuencia: {
    eye: [2.75, 2.03, 0.78],
    at: [0, 1.28, -4.9],
    blocks: [
      [-2.18, 2.18, -5.94, -3.64],
      [-6.76, -5.18, -6.5, -3.15],
      [5.18, 6.76, -6.5, -3.15],
      [-4.16, -2.6, -5.8, -4.28],
      [2.6, 4.16, -5.8, -4.28],
    ],
  },
  intervalos: {
    eye: [0, 1.52, 6.4],
    at: [0, 2.8, -8.4],
    blocks: [-4.4, 4.4].flatMap((x) =>
      [0.7, 3.5].map((z) => [x - 1.6, x + 1.6, z - 0.7, z + 0.93]),
    ),
  },
  estratos: {
    eye: [-1.55, 1.72, 1.7],
    at: [0.25, 2.32, -8.6],
    blocks: [[-6.5, -2.3, 2.97, 4.53]],
  },
  orbital: {
    eye: [-1.8, 1.7, 5.3],
    at: [0, 1.98, -1],
    blocks: [[-2.23, 2.23, -2.67, 0.68]],
  },
};
function release(root) {
  const materials = new Set(),
    geometries = new Set(),
    textures = new Set();
  root.traverse((o) => {
    if (o.geometry) geometries.add(o.geometry);
    if (o.material) for (const m of [].concat(o.material)) materials.add(m);
  });
  for (const m of materials) {
    for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
    m.dispose();
  }
  for (const tex of textures) {
    tex.dispose();
    tex.source.data?.close?.();
  }
  for (const geo of geometries) geo.dispose();
}
export function exhibition(
  scene,
  renderer,
  camera,
  room,
  invalidate,
  economical,
) {
  const config = settings[room.id],
    group = new T.Group(),
    targets = [],
    controller = new AbortController();
  const finish = fitOut(group, room.id, renderer, economical);
  const hitMaterial = new T.MeshBasicMaterial({ visible: false });
  let environment, film, screen, frameCallback;
  function lettering(work, x, y, z, width, bright) {
    const sign = wallLabel(work, "wall", bright, width);
    sign.position.set(x, y, z);
    group.add(sign);
  }
  if (room.id === "frecuencia")
    lettering(
      { ...room.works[0], medium: "Chris Zabriskie", year: 2014 },
      0,
      1.12,
      -4.022,
      0.72,
      false,
    );
  if (room.id === "intervalos")
    lettering(room.works[0], 5.83, 1.67, -8.926, 1.6, false);
  if (room.id === "orbital")
    lettering(
      { title: room.title, medium: room.artist },
      0,
      0.25,
      0.377,
      1.42,
      true,
    );
  if (room.id === "estratos")
    room.works.forEach((w, i) =>
      lettering(w, [-4.86, 0, 4.86][i] + 0.65, 0.75, -8.926, 1.55, true),
    );
  let recordFace, context, analyzer, bars;
  if (room.id === "frecuencia") {
    const c = document.createElement("canvas");
    c.width = c.height = 320;
    const ink = c.getContext("2d");
    ink.fillStyle = "#1a1a1b";
    ink.fillRect(0, 0, 320, 320);
    for (let r = 52; r < 158; r += 2.7) {
      ink.strokeStyle = r % 3 < 1.5 ? "#3b383a" : "#26262b";
      ink.lineWidth = 0.7;
      ink.beginPath();
      ink.arc(160, 160, r, 0, 2 * Math.PI);
      ink.stroke();
    }
    ink.fillStyle = "#c49760";
    ink.beginPath();
    ink.arc(160, 160, 46, 0, 2 * Math.PI);
    ink.fill();
    ink.fillStyle = "#30271c";
    ink.textAlign = "center";
    ink.font = "13px Georgia";
    ink.fillText("CYLINDERS", 160, 147);
    ink.fillRect(157, 157, 6, 6);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    recordFace = new T.Mesh(
      new T.CircleGeometry(0.43, 64),
      new T.MeshBasicMaterial({ map: tex, toneMapped: false }),
    );
    recordFace.rotation.x = -Math.PI / 2;
    recordFace.position.set(-0.34, 1.563, -4.88);
    group.add(recordFace);
  }
  async function toggleFilm() {
    if (!film) {
      film = detachedMedia(document.createElement("video"));
      film.playsInline = true;
      film.loop = true;
      film.preload = "none";
      film.src = room.works[0].url;
      const tex = new T.VideoTexture(film);
      tex.colorSpace = T.SRGBColorSpace;
      screen = new T.Mesh(
        new T.PlaneGeometry(6.06, 4.04),
        new T.MeshBasicMaterial({
          map: tex,
          toneMapped: false,
          color: 0xffffff,
        }),
      );
      screen.position.set(0, 3, -8.395);
      screen.visible = false;
      group.add(screen);
    }
    if (!film.paused) {
      film.pause();
      return false;
    }
    await film.play();
    if (controller.signal.aborted) {
      film.pause();
      return false;
    }
    screen.visible = true;
    invalidate();
    if (film.requestVideoFrameCallback) {
      const next = () => {
        invalidate();
        if (!film.paused && !controller.signal.aborted)
          frameCallback = film.requestVideoFrameCallback(next);
      };
      film.cancelVideoFrameCallback(frameCallback || 0);
      frameCallback = film.requestVideoFrameCallback(next);
    }
    return true;
  }
  scene.add(group, new T.HemisphereLight(0xffe7cc, 0x8f837f, 1.4));
  if (room.id !== "orbital") {
    const key = new T.DirectionalLight(0xffedda, 2.35);
    key.position.set(-3, 5, 4);
    const rim = new T.DirectionalLight(0xd5e4ff, 1.8);
    rim.position.set(3, 2, -5);
    scene.add(key, rim);
  }
  scene.background = new T.Color(
    room.id === "intervalos" ? 0x211618 : 0x24252a,
  );
  scene.fog = null;
  camera.position.set(...config.eye);
  camera.lookAt(...config.at);
  function hit(work, x, y, z, w, h, d) {
    const frame = new T.Mesh(new T.BoxGeometry(w, h, d), hitMaterial);
    group.add(frame);
    frame.position.set(x, y, z);
    targets.push({ group: frame, frame, work });
  }
  if (room.id === "frecuencia")
    hit(room.works[0], 0, 1.0, -4.9, 3.85, 1.7, 1.48);
  if (room.id === "intervalos") hit(room.works[0], 0, 3, -8.4, 9.6, 4.04, 0.08);
  if (room.id === "estratos")
    room.works.forEach((w, i) =>
      hit(w, [-4.86, 0, 4.86][i], 2.63, -8.62, 3.58, 3.38, 0.1),
    );
  if (room.id === "orbital") {
    const lighting = new RoomEnvironment(),
      gen = new T.PMREMGenerator(renderer);
    environment = gen.fromScene(lighting, 0.04);
    scene.environment = environment.texture;
    lighting.dispose();
    gen.dispose();
    const piece = new T.Mesh(
      sculpture(),
      new T.MeshStandardMaterial({
        color: 0xb4733a,
        roughness: 0.155,
        metalness: 0.88,
        side: T.DoubleSide,
      }),
    );
    piece.position.set(0, 2.12, -1);
    piece.rotation.set(0.04, -0.33, 0.12);
    group.add(piece);
    piece.updateMatrixWorld(true);
    // Center the bearing under the actual lowest vertex after rotation.
    const foot = new T.Vector3(0, Infinity, 0),
      v = new T.Vector3();
    const positions = piece.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i).applyMatrix4(piece.matrixWorld);
      if (v.y < foot.y) foot.copy(v);
    }
    piece.position.y += 0.528 - foot.y;
    const bearing = new T.Mesh(
      new T.BoxGeometry(1.18, 0.078, 0.83),
      new T.MeshStandardMaterial({
        color: 0x45342a,
        metalness: 0.55,
        roughness: 0.38,
      }),
    );
    bearing.position.set(foot.x, 0.495, foot.z);
    group.add(bearing);
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d"),
      shade = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
    shade.addColorStop(0, "rgba(58,34,18,.58)");
    shade.addColorStop(0.5, "rgba(55,32,17,.23)");
    shade.addColorStop(1, "rgba(51,28,15,0)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 128, 128);
    const shadow = new T.Mesh(
      new T.PlaneGeometry(3.4, 1.3),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(c),
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(foot.x, 0.466, foot.z);
    group.add(shadow);
    targets.push({ group: piece, frame: piece, work: room.works[0] });
    const key = new T.DirectionalLight(0xffe1b3, 3.9);
    key.position.set(4, 5, 2);
    const rim = new T.DirectionalLight(0xa6ebff, 2.8);
    rim.position.set(-4, 3, -4);
    scene.environmentIntensity = 0.64;
    scene.add(key, rim);
  }
  if (room.id === "estratos") {
    const loader = new T.TextureLoader();
    room.works.forEach((work, i) =>
      loader.load(work.url, (texture) => {
        if (controller.signal.aborted) {
          texture.dispose();
          return;
        }
        texture.colorSpace = T.SRGBColorSpace;
        texture.anisotropy = Math.min(
          8,
          renderer.capabilities.getMaxAnisotropy(),
        );
        const print = new T.Mesh(
          new T.PlaneGeometry(3.02, 3.02),
          new T.MeshBasicMaterial({
            map: texture,
            color: 0xffffff,
            toneMapped: false,
          }),
        );
        print.position.set([-4.86, 0, 4.86][i], 2.63, -8.631);
        group.add(print);
        invalidate();
      }),
    );
  }
  const ready = readBounded(
    art("room-" + room.id + ".glb"),
    3 * 1024 * 1024,
    controller.signal,
  )
    .then((bytes) => new GLTFLoader().parseAsync(bytes.buffer, ""))
    .then(({ scene: model }) => {
      if (controller.signal.aborted) {
        release(model);
        return;
      }
      let textured = true;
      model.traverse((o) => {
        if (!o.isMesh) return;
        const old = o.material;
        const map = old.emissiveMap || old.map;
        if (map)
          map.anisotropy = Math.min(
            4,
            renderer.capabilities.getMaxAnisotropy(),
          );
        if (!map) textured = false;
        o.material = new T.MeshBasicMaterial({
          map,
          side: old.side,
          toneMapped: false,
        });
        finish.light(o.material);
        old.dispose();
      });
      if (!textured) {
        release(model);
        throw Error("Missing exhibition light atlas");
      }
      group.add(model);
      invalidate();
    });
  return {
    ready,
    listen(audio) {
      if (!recordFace || !window.AudioContext) return;
      // Only connect the same-origin recording. Remote tracks keep native playback.
      context ??= new AudioContext();
      void context.resume().catch(() => {});
      if (analyzer) return;
      analyzer = context.createAnalyser();
      analyzer.fftSize = 512;
      analyzer.smoothingTimeConstant = 0.71;
      bars = new Uint8Array(analyzer.frequencyBinCount);
      context.createMediaElementSource(audio).connect(analyzer);
      analyzer.connect(context.destination);
      audio.addEventListener(
        "pause",
        () => {
          finish.spectrum(null);
          invalidate();
        },
        { signal: controller.signal },
      );
    },
    rotateRecord(seconds) {
      if (!recordFace || seconds == null) return false;
      const angle = (-Math.floor(seconds * 15) / 15) * ((Math.PI * 10) / 9);
      if (recordFace.rotation.z === angle) return false;
      if (analyzer) {
        analyzer.getByteFrequencyData(bars);
        finish.spectrum(bars);
      }
      recordFace.rotation.z = angle;
      return true;
    },
    toggleFilm: room.id === "intervalos" ? toggleFilm : null,
    animating: () => film && !film.paused && !film.requestVideoFrameCallback,
    blocks: config.blocks,
    targets,
    portal: new T.Vector3(0, 1.5, 8.6),
    dispose() {
      controller.abort();
      if (context) void context.close().catch(() => {});
      if (film) {
        film.pause();
        film.removeAttribute("src");
        film.load();
        film.cancelVideoFrameCallback?.(frameCallback || 0);
      }
      finish.dispose();
      release(group);
      hitMaterial.dispose();
      environment?.dispose();
    },
  };
}
