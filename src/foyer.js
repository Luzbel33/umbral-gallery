import * as T from "three";
import { courtyard } from "./courtyard.js";

// Film the same room that guests enter. Keep the entrance camera and the
// walk camera separate so the preview never moves the visitor or joins a group.
export function entrance(host, ready) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(49, 1, 0.08, 65);
  let closed = false,
    paused = false,
    shown = true,
    frame = 0,
    last = 0,
    phase = 0,
    rendered = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const schedule = () => {
    if (!closed && !document.hidden && shown && !frame)
      frame = requestAnimationFrame(draw);
  };
  const world = courtyard(scene, renderer, schedule, false, true);
  host.append(renderer.domElement);
  function draw(now) {
    frame = 0;
    if (closed || document.hidden || !shown) return;
    const moving = !paused && !reduced.matches;
    if (moving && now - last < 40) return schedule();
    if (moving) phase += Math.min(70, now - last) * 0.001;
    last = now;
    const aspect = camera.aspect;
    const narrow = aspect < 1.05;
    const x = (narrow ? 1.65 : 2.5) + Math.sin(phase * 0.21) * 0.85;
    camera.position.set(
      x,
      1.68 + 0.18 * Math.sin(phase * 0.34),
      narrow ? 8.23 : 7.65,
    );
    camera.lookAt(0, 2.91, -0.4);
    camera.setViewOffset(
      1000,
      1000,
      narrow ? 0 : -Math.min(180, aspect * 90),
      narrow ? 115 : -5,
      1000,
      1000,
    );
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    world.waterTime(phase * 1000);
    renderer.render(scene, camera);
    if (!rendered) {
      rendered = true;
      host.classList.add("live");
      ready();
    }
    if (moving) schedule();
  }
  function size() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(
      Math.min(Math.max(1, devicePixelRatio), Math.sqrt(2000000 / (w * h))),
    );
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1.05 ? 68 : 52;
    schedule();
  }
  const fit = new ResizeObserver(size);
  fit.observe(host);
  const screen = new IntersectionObserver(([entry]) => {
    shown = entry.isIntersecting;
    schedule();
  });
  screen.observe(host);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", schedule);
  renderer.domElement.addEventListener("webglcontextlost", dispose);
  size();
  function dispose() {
    if (closed) return;
    closed = true;
    fit.disconnect();
    screen.disconnect();
    document.removeEventListener("visibilitychange", schedule);
    reduced.removeEventListener("change", schedule);
    cancelAnimationFrame(frame);
    renderer.domElement.removeEventListener("webglcontextlost", dispose);
    host.classList.remove("live");
    const control = host.parentElement?.querySelector("#motion");
    if (control) control.hidden = true;
    renderer.domElement.remove();
    world.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return {
    dispose,
    pause(value) {
      paused = value;
      schedule();
    },
  };
}
