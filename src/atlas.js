import * as T from "three";
import { wings } from "./wing-material.js";
import { filigree } from "./filigree.js";
import { art } from "./catalog.js";

// These palettes are display RGB, matching the ink and light layers in the shader.
const palettes = [
  [
    [0.01, 0.11, 0.24],
    [0.07, 1.05, 0.95],
    [1, 0.32, 0.046],
  ],
  [
    [0.044, 0.01, 0.24],
    [0.31, 0.71, 1.25],
    [0.76, 0.45, 1],
  ],
  [
    [0.29, 0.064, 0.033],
    [1, 0.6, 0.27],
    [0.08, 0.76, 0.61],
  ],
  [
    [0.34, 0.01, 0.065],
    [1.21, 0.22, 0.12],
    [1, 0.58, 0.16],
  ],
];
function dust(small) {
  const count = small ? 850 : 1750;
  let seed = 1381;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const coordinates = [];
  for (let i = 0; i < count; i++) {
    const a = rand() * 8.9,
      r = 200 + rand() * 420;
    const x = Math.sin(a) * r * 1.43,
      y = Math.cos(a) * r * 0.84;
    coordinates.push(x, y, (rand() - 0.84) * 450);
  }
  // Fine dust caught in the wake of the moving wings.
  for (let i = 0; i < count * 3; i++) {
    const a = rand() * Math.PI * 2;
    const t = rand() ** 3;
    const radius = 1 + (rand() - 0.46) * (0.6 * t + 0.05);
    const x = Math.sin(a) * 452 * radius;
    const y =
      (Math.cos(a) * 184 - 58 * Math.sin(2 * a + 0.7)) * radius + 0.48 * x;
    coordinates.push(x, y, -185 - t * 65);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(coordinates, 3),
  );
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { clock: { value: 0 }, scale: { value: 1 } },
    vertexShader: `
      uniform float clock,scale;
      varying float fade, size;
      void main(){
        vec3 a=position;
        float t=clock*.34+a.x;
        a.xy+=vec2(cos(t),sin(t*.71))*3.8;
        size=pow(fract(a.y*23.4),9.);
        fade=(.31+.24*sin(t*2.2))*(1.-smoothstep(260.,580.,length(a.xy)));
        if(a.z < -184. && a.z > -251.) {
          a.y+=10.*sin(clock*.52+a.x*.012);
          fade*=.62;
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(a,1.);
        gl_PointSize=scale*(2.1+size*12.);
      }`,
    fragmentShader: `
      varying float fade,size;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(1.,.77,.42,fade*(pow(max(1.-d,0.),3.)+(.36-size*.27)*(1.-smoothstep(.1,.55,d))));
      }`,
  });
  return new T.Points(geometry, mat);
}

export async function createAtlas(host) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const small = (navigator.deviceMemory || 8) <= 4 || innerWidth < 720;
  const image = new Image();
  image.src = art("earth-parana_delta_0-hero.webp");
  await image.decode();
  if (!host.isConnected) return;
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  const camera = new T.PerspectiveCamera(32, 1, 10, 2400);
  camera.position.z = 1240;
  const scene = new T.Scene();
  const insect = new T.Group();
  const specks = dust(small);
  const gem = filigree(0x00b3a6);
  insect.add(gem);
  const key = new T.DirectionalLight(0xffecce, 3);
  key.position.set(-3, 4, 5);
  scene.add(insect, specks, key, new T.AmbientLight(0xdcdcff, 1.2));
  const printMap = new T.Texture(image);
  printMap.needsUpdate = true;
  const uniforms = {
    printMap: { value: printMap },
    series: { value: 0 },
    darkInk: { value: new T.Vector3() },
    lightInk: { value: new T.Vector3() },
    trim: { value: new T.Vector3() },
    lightPos: { value: new T.Vector2() },
  };
  const panels = [],
    profiles = [];
  for (const upper of [false, true]) {
    const { geo, material, shape } = wings(upper, small, uniforms);
    profiles.push(shape);
    for (const side of [-1, 1]) {
      const wing = new T.Mesh(geo, material);
      wing.scale.x = side;
      wing.renderOrder = upper ? 2 : 1;
      insect.add(wing);
      panels.push({ wing, side, upper });
    }
  }
  let paused = false,
    frame,
    last = 0,
    clock = 0,
    opening = 0,
    index,
    requested,
    visible = true,
    disposed = false;
  let drag,
    pitch = 0,
    yaw = 0,
    turn = 0;
  const pointer = new T.Vector2(),
    ease = new T.Vector2();
  const controller = new AbortController();
  const listen = (node, name, fn) =>
    node.addEventListener(name, fn, { signal: controller.signal });
  function apply(i) {
    index = i;
    profiles.forEach((shape) => shape(i));
    const [low, high, trim] = palettes[i];
    uniforms.series.value = i;
    uniforms.darkInk.value.set(...low);
    uniforms.lightInk.value.set(...high);
    uniforms.trim.value.set(...trim);
    gem.children[1].material.color.setRGB(...high);
  }
  function draw(now) {
    frame = 0;
    if (
      disposed ||
      !visible ||
      document.hidden ||
      document.querySelector("dialog[open]")
    )
      return;
    const dt = Math.min(0.05, (now - last) / 1000);
    const moving = !reduce.matches && !paused;
    if (
      moving &&
      last &&
      now - last < 1000 / (small ? 32 : 52) &&
      !drag &&
      !opening
    )
      return schedule();
    last = now;
    if (moving) clock += dt;
    opening = moving ? Math.max(0, opening - dt * 1.24) : 0;
    if (requested !== index && opening <= 0.5) apply(requested);
    const fold = Math.pow(Math.sin(opening * Math.PI), 3);
    ease.lerp(pointer, moving ? 1 - Math.exp(-dt * 5) : 1);
    uniforms.lightPos.value.copy(ease).multiplyScalar(0.52);
    const wave = Math.sin(clock * 1.64 + 0.22 * Math.sin(clock * 1.4));
    const pulse = Math.pow(Math.max(0, Math.cos(clock * 1.07)), 14);
    const slope = 0.21 + wave * 0.106 + pulse * 0.19 + fold * 1.13;
    for (const { wing, side, upper } of panels) {
      wing.rotation.y = -side * (slope + (upper ? 0.037 : -0.07));
      wing.rotation.z =
        side * (upper ? 0.024 * wave : -0.032 * wave + 0.045 * index);
      wing.scale.x = side * (upper ? 1 : 1 - 0.05 * index);
    }
    if (!drag) turn *= Math.exp(-4 * dt);
    if (!moving) turn = 0;
    if (!paused) {
      yaw +=
        ((drag ? turn : turn + ease.x * 0.32) - yaw) *
        (moving ? 1 - Math.exp(-dt * 8) : 1);
      pitch +=
        ((drag ? pointer.y * 0.45 : ease.y * 0.22) - pitch) *
        (moving ? 1 - Math.exp(-dt * 6) : 1);
    }
    insect.rotation.set(
      -0.11 + pitch + 0.06 * Math.sin(clock * 0.76),
      -0.23 + yaw + 0.07 * Math.cos(clock * 0.7) + fold * 0.13,
      -0.185 + 0.042 * Math.sin(clock * 0.68) - 0.038 * ease.x + fold * 0.18,
      "YXZ",
    );
    insect.position.y = -3 + Math.sin(clock * 1.27) * 7 + fold * 9;
    // Pull the sculpture away from the near plane when a wing turns forward.
    insect.position.z =
      -Math.abs(pitch) * 228 - Math.abs(yaw) * 120 - fold * 250;
    specks.material.uniforms.clock.value = clock;
    specks.rotation.z = Math.sin(clock * 0.17) * 0.09;
    renderer.render(scene, camera);
    host.classList.add("live");
    if (moving) schedule();
  }
  function schedule() {
    if (!frame && !disposed && visible && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  function size() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(
      Math.max(1.45, devicePixelRatio),
      2,
      Math.sqrt((small ? 860000 : 1880000) / (w * h)),
    );
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.zoom = Math.min(0.975, camera.aspect * 0.754);
    camera.updateProjectionMatrix();
    specks.material.uniforms.scale.value = ratio * Math.min(1.35, w / 800);
    schedule();
  }
  const resize = new ResizeObserver(size);
  resize.observe(host);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  intersection.observe(host);
  const modal = new MutationObserver(schedule);
  modal.observe(document.querySelector("#panel"), {
    attributes: true,
    attributeFilter: ["open"],
  });
  listen(document, "visibilitychange", schedule);
  listen(reduce, "change", () => {
    pointer.set(0, 0);
    schedule();
  });
  listen(host, "pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    drag = { x: e.clientX };
  });
  listen(host, "pointermove", (e) => {
    if (!e.isPrimary || reduce.matches || paused) return;
    const b = host.getBoundingClientRect();
    pointer.set(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      ((e.clientY - b.top) / b.height) * 2 - 1,
    );
    if (drag) turn = T.MathUtils.clamp((e.clientX - drag.x) * 0.007, -1, 1);
    schedule();
  });
  listen(host, "pointerleave", () => {
    if (!drag && !paused) pointer.set(0, 0);
  });
  listen(host, "lostpointercapture", () => {
    drag = null;
    if (!paused) pointer.set(0, 0);
    schedule();
  });
  listen(canvas, "webglcontextlost", dispose);
  function dispose() {
    if (disposed) return;
    disposed = true;
    controller.abort();
    cancelAnimationFrame(frame);
    host.classList.remove("live");
    resize.disconnect();
    intersection.disconnect();
    modal.disconnect();
    // Mirrored wings share their geometry and material.
    const resources = new Set();
    scene.traverse((o) => {
      resources.add(o.geometry);
      resources.add(o.material?.matcap);
      resources.add(o.material?.uniforms?.ink?.value);
      resources.add(o.material);
    });
    for (const resource of resources) resource?.dispose();
    printMap.dispose();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    canvas.remove();
  }
  host.append(canvas);
  size();
  return {
    set(i) {
      requested = i;
      if (index === undefined || reduce.matches || paused) apply(i);
      else opening = 1;
      schedule();
    },
    pause(value) {
      paused = value;
      if (!paused || requested !== index) schedule();
    },
    dispose,
  };
}
