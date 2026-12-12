import * as T from "three";
import { identity } from "./identity.js";

// A small pleated coat is built around elliptical rings. The hem opens over
// the moving legs, and the high collar meets the articulated head.
function mantle() {
  const rings = [
    [0.54, 0.3, 0.2],
    [0.59, 0.3, 0.2],
    [0.98, 0.205, 0.14],
    [1.26, 0.219, 0.135],
    [1.37, 0.245, 0.129],
    [1.45, 0.116, 0.1],
  ];
  const vertices = [],
    faces = [],
    n = 64;
  rings.forEach(([y, w, d], j) => {
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n,
        pleat = Math.cos(12 * a) * 0.012 * (1 - j / 6);
      vertices.push(
        (w + pleat) * Math.sin(a),
        y + 0.025 * Math.sin(a * 3) * (1 - j / 5),
        (d + pleat) * Math.cos(a),
      );
      if (!j) continue;
      const k = (j - 1) * n + i,
        next = (j - 1) * n + ((i + 1) % n);
      faces.push(k, next, k + n, next, next + n, k + n);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}
export function visitor(peer) {
  const { color, name } = identity(peer);
  const root = new T.Group(),
    coat = new T.Group(),
    head = new T.Group();
  root.add(coat);
  coat.add(head);
  head.position.y = 1.615;
  const cloth = new T.MeshStandardMaterial({
    color,
    roughness: 0.64,
    side: T.DoubleSide,
  });
  const velvet = new T.MeshStandardMaterial({
    color: 0x252530,
    roughness: 0.72,
  });
  const enamel = new T.MeshStandardMaterial({
    color: 0xffe8c1,
    roughness: 0.29,
    metalness: 0.19,
  });
  const visor = new T.MeshStandardMaterial({
    color: 0x191923,
    roughness: 0.15,
    metalness: 0.38,
  });
  const glow = new T.MeshBasicMaterial({ color, toneMapped: false });
  const sphere = new T.SphereGeometry(1, 24, 16);
  function part(parent, geo, mat, x, y, z, w, h, d) {
    const mesh = new T.Mesh(geo, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  part(coat, mantle(), cloth, 0, 0, 0, 1, 1, 1);
  part(coat, sphere, velvet, 0, 1.447, 0, 0.183, 0.069, 0.155);
  part(head, sphere, enamel, 0, 0.018, 0, 0.155, 0.182, 0.157);
  part(head, sphere, visor, 0, 0.007, -0.054, 0.151, 0.139, 0.138);
  const legs = [];
  for (const s of [-1, 1]) {
    part(head, sphere, glow, s * 0.05, 0.01, -0.186, 0.012, 0.024, 0.009);
    part(head, sphere, cloth, s * 0.147, 0, 0.002, 0.029, 0.07, 0.059);
    const leg = new T.Group();
    root.add(leg);
    leg.position.set(s * 0.104, 0.73, 0);
    part(
      leg,
      new T.CapsuleGeometry(0.072, 0.48, 4, 10),
      velvet,
      0,
      -0.35,
      0,
      1,
      1,
      1,
    );
    part(leg, sphere, visor, 0, -0.652, -0.044, 0.089, 0.078, 0.15);
    part(leg, sphere, enamel, 0, -0.691, -0.05, 0.092, 0.036, 0.15);
    const arm = part(
      coat,
      new T.CapsuleGeometry(0.071, 0.37, 5, 10),
      cloth,
      s * 0.233,
      1.124,
      0,
      1,
      1,
      1,
    );
    arm.rotation.z = s * 0.08;
    part(coat, sphere, velvet, s * 0.255, 0.841, -0.014, 0.064, 0.089, 0.064);
    legs.push(leg);
  }
  part(coat, sphere, enamel, 0.068, 1.321, -0.134, 0.029, 0.029, 0.013);
  const shadow = document.createElement("canvas");
  shadow.width = shadow.height = 96;
  const c = shadow.getContext("2d"),
    fade = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  fade.addColorStop(0, "#100813ac");
  fade.addColorStop(1, "#10081300");
  c.fillStyle = fade;
  c.fillRect(0, 0, 96, 96);
  const contact = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadow),
    transparent: true,
    depthWrite: false,
  });
  part(
    root,
    new T.PlaneGeometry(1, 1),
    contact,
    0,
    0.024,
    0,
    1.15,
    0.95,
    1,
  ).rotation.x = -Math.PI / 2;
  const label = document.createElement("canvas");
  label.width = 512;
  label.height = 108;
  const g = label.getContext("2d");
  const map = new T.CanvasTexture(label);
  map.colorSpace = T.SRGBColorSpace;
  const tag = new T.Sprite(
    new T.SpriteMaterial({ map, toneMapped: false, depthWrite: false }),
  );
  tag.position.y = 2.03;
  root.add(tag);
  function caption(talking) {
    g.clearRect(0, 0, 512, 108);
    g.font = '600 44px "Space Grotesk Variable", sans-serif';
    const title =
      Array.from(name).slice(0, 19).join("") +
      (Array.from(name).length > 19 ? "…" : "");
    const width = Math.min(508, g.measureText(title).width + 105);
    const left = 256 - width / 2;
    g.beginPath();
    g.roundRect(left, 6, width, 96, 46);
    g.fillStyle = talking ? color : "#121216ed";
    g.fill();
    g.fillStyle = talking ? "#161616" : color;
    if (talking) {
      for (let i = 0; i < 3; i++)
        g.fillRect(left + 26 + i * 10, i === 1 ? 30 : 40, 6, i === 1 ? 48 : 28);
    } else {
      g.beginPath();
      g.arc(left + 39, 54, 12, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = talking ? "#141414" : "#ffffff";
    g.textBaseline = "middle";
    g.fillText(title, left + 69, 55, width - 98);
    map.needsUpdate = true;
  }
  caption(false);
  let phase = 0,
    speaking = false,
    velocity = 0;
  return {
    root,
    to: new T.Vector3(),
    yaw: 0,
    tick(dt, position, talk, reduced) {
      const prior = root.visible;
      const distance = Math.hypot(
        position.x - root.position.x,
        position.z - root.position.z,
      );
      root.visible = distance > 0.63;
      const changed = talk !== speaking;
      if (changed) {
        speaking = talk;
        caption(talk);
      }
      const stride = root.position.distanceTo(this.to);
      const diff = this.yaw - root.rotation.y;
      const angle = Math.atan2(Math.sin(diff), Math.cos(diff));
      const before = velocity;
      velocity = T.MathUtils.damp(velocity, Math.min(1, stride * 3), 9, dt);
      if (velocity < 0.01) velocity = 0;
      root.position.lerp(this.to, 1 - Math.exp(-4.5 * dt));
      root.rotation.y += angle * (1 - Math.exp(-7 * dt));
      phase += dt * 9;
      const step = reduced ? 0 : Math.sin(phase) * velocity;
      legs[0].rotation.x = step * 0.47;
      legs[1].rotation.x = -step * 0.47;
      coat.position.y = Math.abs(step) * 0.048;
      head.rotation.y = angle * 0.22;
      const size = T.MathUtils.clamp(distance * 0.23, 0.86, 1.85);
      const resized = Math.abs(tag.scale.x - size) > 0.002;
      if (resized) tag.scale.set(size, (size * 108) / 512, 1);
      return (
        prior !== root.visible ||
        resized ||
        stride > 0.002 ||
        Math.abs(angle) > 0.002 ||
        before > 0 ||
        changed
      );
    },
    dispose() {
      root.removeFromParent();
      const resources = new Set();
      root.traverse((o) => {
        if (o.isMesh) resources.add(o.geometry);
        if (o.material) resources.add(o.material);
        if (o.material?.map) resources.add(o.material.map);
      });
      for (const obj of resources) obj.dispose();
    },
  };
}
