import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Bake the small gold fittings into a single mesh instead of submitting
// hundreds of draw calls. The cabochons share their own lacquer material.
export function filigree(tint) {
  const root = new T.Group(),
    parts = [[], [], []];
  const metal = new T.MeshMatcapMaterial({
    matcap: reflection(),
    color: 0xffe0a2,
  });
  const glass = new T.MeshPhongMaterial({
    color: tint,
    shininess: 60,
    specular: 0xfffffa,
  });
  const black = new T.MeshPhongMaterial({
    color: 0x17171c,
    shininess: 85,
    specular: 0xe3c4a3,
  });
  const point = (x, y, z) => new T.Vector3(x, y, z);
  function bead(x, y, z, w, h = w, d = w, t = 0, angle = 0) {
    const g = new T.SphereGeometry(1, w < 2 ? 8 : 24, w < 2 ? 5 : 16);
    parts[t].push(g.scale(w, h, d).rotateZ(angle).translate(x, y, z));
  }
  function collar(x, y, z, r, s, angle = 0, squash = 1) {
    const g = new T.TorusGeometry(r, s, 8, 42);
    parts[0].push(g.scale(squash, 1, 1).rotateX(angle).translate(x, y, z));
  }
  function stem(start, a, b, end, thickness) {
    const curve = new T.CubicBezierCurve3(start, a, b, end);
    parts[0].push(new T.TubeGeometry(curve, 36, thickness, 7, false));
    return curve;
  }
  for (let i = 0; i < 9; i++) {
    const y = -16 - i * 10,
      r = 9.4 - i * 0.66;
    bead(0, y, 8, r, 10, r, 2);
    collar(0, y - 4, 8, r * 0.96, 1.25, 1.44);
    bead(0, y, 8 + r, r * 0.48, 4.3, 1.7, i % 2 ? 1 : 0);
    for (const s of [-1, 1]) bead(s * r * 0.66, y + 1, 8 + r * 0.77, 1);
  }
  bead(0, -107, 8, 2.3, 6, 2);
  bead(0, 13, 10, 15, 28, 14, 2);
  bead(0, 43, 12, 10, 10, 9, 2);
  collar(0, 35, 12, 10, 1.65, 1.28);
  for (const s of [-1, 1]) {
    bead(s * 6.3, 45, 17, 4.8, 5.5, 4);
    bead(s * 6.3, 45, 19, 4, 4.6, 4, 2);
    const crown = stem(
      point(s * 4, 48, 10),
      point(s * 17, 84, 16),
      point(s * 54, 111, 8),
      point(s * 81, 130, 20),
      0.94,
    );
    for (let i = 1; i < 21; i++) {
      const p = crown.getPoint(i / 21);
      bead(p.x, p.y, p.z, i / 36 + 0.92);
    }
    bead(s * 82, 131, 20, 2.4, 7, 2.4, 0, -s * 0.85);
    bead(s * 84, 133, 21, 1.5, 4.6, 1.5, 1, -s * 0.85);
    for (let i = 0; i < 3; i++) {
      stem(
        point(s * 5, 14 + i * 5, 5),
        point(s * 28, 9 + i * 12, 1),
        point(s * 39, -25 + i * 32, -5),
        point(s * (63 - 13 * i), -36 + 48 * i, -8),
        1.3,
      );
    }
    stem(
      point(s * 6, 30, 22),
      point(s * 21, 28, 16),
      point(s * 14, -8, 23),
      point(0, -16, 19),
      1.8,
    );
    for (let i = 0; i < 14; i++)
      bead(s * (11 + Math.cos(i * 0.28) * 2.2), 25 - i * 2.5, 21.8, 1.06);
  }
  collar(0, 13, 24, 14, 1.9, 0, 0.67);
  bead(0, 13, 24, 8.6, 13, 6, 1);
  for (const y of [31, -5]) {
    collar(0, y, 23, 4.1, 1.05);
    bead(0, y, 23, 3.5, 3.5, 3.5, 1);
  }
  parts.forEach((set, i) => {
    const mesh = new T.Mesh(mergeGeometries(set), [metal, glass, black][i]);
    root.add(mesh);
    set.forEach((g) => g.dispose());
  });
  return root;
}

function reflection() {
  const c = document.createElement("canvas");
  c.width = c.height = 192;
  const ctx = c.getContext("2d");
  const backdrop = ctx.createLinearGradient(0, 0, 52, 191);
  [
    "#35200f",
    "#fff4cf",
    "#6c4020",
    "#1c0d08",
    "#ffe79f",
    "#fff",
    "#683817",
    "#130c08",
    "#ffe5b0",
  ].forEach((color, i) => backdrop.addColorStop(i / 8, color));
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, 192, 192);
  for (const [x, y, r] of [
    [52, 45, 52],
    [165, 101, 29],
    [23, 135, 36],
  ]) {
    const light = ctx.createRadialGradient(x, y, 6, x, y, r);
    light.addColorStop(0, "#fff");
    light.addColorStop(1, "#fff0");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 192, 192);
  }
  return new T.CanvasTexture(c);
}
