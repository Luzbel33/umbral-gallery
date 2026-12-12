import * as T from "three";
import { gsap } from "gsap";
import { makeObjects } from "./objects.js";

export function createEdition(host) {
  const small = innerWidth < 750 || (navigator.deviceMemory || 8) <= 4;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const canvas = renderer.domElement;
  host.append(canvas);
  const scene = new T.Scene();
  const eye = new T.PerspectiveCamera(29, 1, 0.1, 28);
  eye.position.z = 8.5;
  const collection = makeObjects(small, schedule);
  const target = new T.Vector2(),
    tilt = new T.Vector2();
  const controller = new AbortController();
  const listen = (node, type, fn) =>
    node.addEventListener(type, fn, { signal: controller.signal });
  let current,
    index,
    drag,
    spin = 0,
    goal = 0,
    visible = true,
    paused = false,
    closed = false,
    frame = 0,
    last = 0,
    transition;
  const pose = { scale: 1, turn: 0 };
  const panel = document.querySelector("#panel");
  function schedule() {
    if (!closed && !frame && visible && !document.hidden && !panel.open)
      frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || panel.open || !current) return;
    const animate = !paused && !reduce.matches;
    const dt = Math.min(0.05, (now - last) * 0.001);
    if (animate && !drag && !transition && dt < (small ? 0.031 : 0.015))
      return schedule();
    last = now;
    if (animate) collection.time.value += dt;
    const t = collection.time.value;
    const speed = animate ? 1 - Math.exp(-dt * 6) : 1;
    if (!paused) tilt.lerp(target, speed);
    spin += (goal - spin) * speed;
    const lifted = 0.05 * Math.sin(t * 1.3);
    const form = current.children[0];
    const rotation = [
      -0.21,
      0.2 * Math.cos(0.31 * t) + 0.12,
      -0.24 + 0.18 * Math.sin(0.4 * t),
    ];
    if (index === 1) rotation.splice(0, 3, 0.32, 0.38, 0.29 * t);
    if (index === 2) rotation.splice(0, 3, 0.32, -0.24, 0.2 + 0.22 * t);
    if (index === 3) rotation.splice(0, 3, -0.5, 0.3, 0.3 - 0.17 * t);
    form.rotation.set(...rotation);
    current.rotation.set(
      tilt.y * 0.34,
      tilt.x * 0.51 + spin + pose.turn,
      0.05 * Math.sin(0.81 * t),
    );
    current.position.y = lifted;
    current.scale.setScalar(pose.scale * (index === 3 ? 0.91 : 1));
    for (let j = 1; j < current.children.length; j++)
      current.children[j].rotation.z = t * 0.8 + j;
    renderer.render(scene, eye);
    host.classList.add("live");
    if (animate) schedule();
  }
  function fit() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!(w && h)) return;
    renderer.setPixelRatio(
      Math.min(
        Math.max(devicePixelRatio, 1.3),
        2,
        Math.sqrt((small ? 820000 : 1550000) / (w * h)),
      ),
    );
    renderer.setSize(w, h, false);
    eye.aspect = w / h;
    eye.zoom = Math.min(1, eye.aspect) * (innerWidth < 750 ? 0.96 : 1.04);
    eye.updateProjectionMatrix();
    schedule();
  }
  function mount(i) {
    if (current) scene.remove(current);
    index = i;
    current = collection.get(i);
    scene.add(current);
    spin = goal = 0;
    schedule();
  }
  let requested;
  function change(i) {
    requested = i;
    transition?.kill();
    transition = null;
    if (!current || paused || reduce.matches || index === i) {
      pose.turn = 0;
      pose.scale = 1;
      mount(i);
      return;
    }
    const sign = (i - index + 4) % 4 === 3 ? -1 : 1;
    transition = gsap
      .timeline({
        onUpdate: schedule,
        onComplete: () => {
          transition = null;
          schedule();
        },
      })
      .to(pose, {
        turn: sign * 1.7,
        scale: 0.017,
        duration: 0.28,
        ease: "power3.in",
      })
      .call(() => {
        mount(i);
        pose.turn = -sign * 1.5;
      })
      .to(pose, { scale: 1, turn: 0, duration: 0.75, ease: "expo.out" });
  }
  const size = new ResizeObserver(fit);
  size.observe(host);
  const exposure = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  exposure.observe(host);
  const dialog = new MutationObserver(schedule);
  dialog.observe(panel, { attributes: true, attributeFilter: ["open"] });
  listen(document, "visibilitychange", schedule);
  listen(reduce, "change", () => {
    target.set(0, 0);
    change(requested);
  });
  listen(host, "pointerdown", (e) => {
    if (e.isPrimary && e.button === 0) drag = { x: e.clientX, start: goal };
  });
  listen(host, "pointermove", (e) => {
    if (!e.isPrimary || reduce.matches || paused) return;
    const b = host.getBoundingClientRect();
    target.set(
      ((e.clientX - b.left) * 2) / b.width - 1,
      ((e.clientY - b.top) * 2) / b.height - 1,
    );
    if (drag) goal = drag.start + ((e.clientX - drag.x) * 5) / b.width;
    schedule();
  });
  function reset() {
    drag = null;
    target.set(0, 0);
    goal = Math.round(goal / (2 * Math.PI)) * 2 * Math.PI;
    schedule();
  }
  listen(host, "lostpointercapture", reset);
  listen(host, "pointerleave", () => {
    if (!drag) reset();
  });
  listen(canvas, "webglcontextlost", dispose);
  function dispose() {
    if (closed) return;
    closed = true;
    controller.abort();
    transition?.kill();
    cancelAnimationFrame(frame);
    size.disconnect();
    exposure.disconnect();
    dialog.disconnect();
    host.classList.remove("live");
    collection.dispose();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    canvas.remove();
  }
  fit();
  return {
    dispose,
    set: change,
    pause(value) {
      paused = value;
      if (paused) transition?.progress(1);
      schedule();
    },
  };
}
