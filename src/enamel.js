import * as T from "three";

// Wing coordinates in the hinge plane. The four layers of the mask are
// pigment, gold, porcelain and the silhouette. Lighting stays in 3D.
const fore = {
  edge: "M 4 6 C 72 120 246 222 349 228 C 366 228 355 206 349 189 Q 336 164 339 145 Q 318 121 323 101 Q 294 80 298 60 Q 266 46 268 24 Q 230 14 228 -6 Q 204 -2 186 -25 C 124 -45 38 -19 4 6Z",
  panel:
    "M 9 7 C 86 121 235 198 338 218 Q 319 195 314 176 Q 290 155 292 137 Q 264 121 265 102 Q 231 96 222 72 Q 196 79 182 48 C 140 51 96 14 9 7Z",
  veins: [
    "M7 7 Q140 140 289 190 Q322 202 355 220",
    "M9 6 Q104 83 160 90 Q222 103 292 137 L340 148",
    "M7 4 Q81 62 145 61 Q173 59 182 48 L228 -6",
    "M145 61 Q152 83 160 90 Q174 106 171 131",
    "M177 100 Q240 143 314 176 L350 190",
    "M153 77 Q223 79 265 102 L323 101",
    "M169 56 Q188 54 222 72 L298 60",
    "M7 4 C82 19 117 30 149 23 Q180 19 186 -25",
    "M3 5 C80 -3 98 -14 137 -30",
    "M222 72 Q241 45 268 24",
  ],
  cells: [
    "M16 13 Q121 143 305 209 Q152 141 16 13Z",
    "M27 23 Q106 83 151 86 Q139 71 146 65 Q78 59 27 23Z",
    "M25 12 Q113 50 163 49 C171 46 151 27 136 28 Q90 31 25 12Z",
    "M41 5 Q152 38 161 -2 C145 -18 102 -15 41 5Z",
    "M170 96 Q257 136 304 173 Q248 152 170 96Z",
    "M161 82 Q192 82 249 102 Q216 108 161 82Z",
    "M165 68 Q204 64 215 73 Q194 79 165 68Z",
  ],
  // Spots follow the scalloped margin of each pair of wings.
  spots: [
    [327, 186, 10, 5, 0.41],
    [315, 155, 13, 6, 0.35],
    [293, 120, 15, 7, 0.04],
    [265, 83, 17, 7, -0.09],
    [239, 51, 16, 7, -0.34],
    [206, 23, 15, 7, -0.74],
    [173, -3, 10, 5, -0.95],
    [142, -20, 8, 3, -1],
  ],
  eye: [273, 160, 16],
};
const hind = {
  edge: "M 6 6 Q 145 57 235 -8 Q 242 -44 216 -57 Q 226 -91 194 -98 Q 202 -127 172 -132 C 173 -171 215 -231 195 -251 C 168 -243 177 -184 144 -148 Q 121 -168 97 -143 Q 73 -161 58 -134 Q 33 -140 29 -114 Q 6 -109 14 -79 Q 1 -63 6 6Z",
  panel:
    "M 9 5 Q 151 28 213 -9 Q 211 -32 191 -40 Q 186 -65 168 -68 Q 160 -89 140 -93 Q 120 -119 99 -109 Q 71 -128 56 -100 C 17 -97 11 -26 9 5Z",
  veins: [
    "M8 1 Q140 16 216 -57",
    "M8 3 Q124 -10 194 -98",
    "M8 1 Q89 -29 139 -93 Q154 -116 172 -132",
    "M7 0 Q80 -38 98 -108 L96 -143",
    "M9 -3 Q35 -61 55 -100 L58 -134",
    "M8 -7 Q20 -42 18 -69 L29 -114",
    "M90 -69 Q133 -67 151 -36 L161 -26",
    "M139 -93 C159 -136 184 -151 194 -248",
  ],
  cells: [
    "M21 -4 Q142 17 198 -32 C186 -37 163 -32 145 -30 Q107 -16 21 -4Z",
    "M23 -9 Q91 -16 154 -62 C124 -65 85 -42 23 -9Z",
    "M16 -9 Q118 -61 129 -95 Q83 -94 16 -9Z",
    "M19 -25 Q64 -94 93 -107 Q67 -117 56 -96Z",
    "M17 -33 Q35 -73 47 -94 Q22 -95 17 -33Z",
  ],
  spots: [
    [220, -30, 9, 5, -0.4],
    [202, -65, 11, 6, -0.62],
    [181, -104, 10, 5, -0.8],
    [123, -139, 11, 5, -1.3],
    [76, -130, 9, 5, -1.4],
    [43, -115, 7, 4, -1.7],
    [22, -90, 6, 3, -1.9],
  ],
  eye: [150, -111, 19],
};
function medallion(c, [x, y, r]) {
  c.save();
  c.translate(x, y);
  for (const [radius, color] of [
    [1.16, "#030000"],
    [1.04, "#00fc00"],
    [0.96, "#380001"],
    [0.84, "#f40000"],
    [0.67, "#00d800"],
    [0.62, "#080000"],
    [0.43, "#0000c0"],
    [0.35, "#210000"],
  ]) {
    c.beginPath();
    c.arc(0, 0, r * radius, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  for (let i = 0; i < 20; i++) {
    c.rotate(Math.PI / 10);
    c.fillStyle = "#00ff70";
    c.beginPath();
    c.arc(0.82 * r, 0, 0.84, 0, 2 * Math.PI);
    c.fill();
  }
  c.restore();
}
export function enamel(upper, resolution) {
  const layer = upper ? fore : hind;
  const canvas = document.createElement("canvas");
  canvas.width = resolution;
  canvas.height = resolution * 0.75;
  const c = canvas.getContext("2d");
  c.scale(resolution / 384, -resolution / 384);
  c.translate(0, upper ? -240 : -32);
  const outline = new Path2D(layer.edge);
  c.fillStyle = "#160000";
  c.fill(outline);
  c.clip(outline);
  c.lineCap = "round";
  function line(path, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(path);
  }
  const panel = new Path2D(layer.panel);
  c.fillStyle = "#a50000";
  c.fill(panel);
  line(panel, "#090000", 6);
  line(panel, "#00aa00", 1.2);
  for (const path of layer.cells) {
    const cell = new Path2D(path);
    c.fillStyle = "#ed0000";
    c.fill(cell);
    line(cell, "#770000", 1);
  }
  const paths = layer.veins.map((d) => new Path2D(d));
  for (const [color, width] of [
    ["#160000", 4.4],
    ["#020000", 2.8],
    ["#00bd00", 1.35],
    ["#00ff20", 0.55],
  ]) {
    paths.forEach((p) => line(p, color, width));
  }
  for (const [x, y, w, h, a] of layer.spots) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    for (const [k, fill] of [
      [1.44, "#040000"],
      [1.26, "#00e800"],
      [1.1, "#090000"],
      [0.9, "#0000ff"],
    ]) {
      c.beginPath();
      c.ellipse(0, 0, w * k, h * k, 0, 0, Math.PI * 2);
      c.fillStyle = fill;
      if (k < 1) {
        const stone = c.createRadialGradient(-w * 0.29, -h * 0.28, 0, 0, 0, w);
        stone.addColorStop(0, "#00dfff");
        stone.addColorStop(0.18, "#0027ff");
        stone.addColorStop(0.65, "#0000ce");
        stone.addColorStop(1, "#080033");
        c.fillStyle = stone;
      }
      c.fill();
    }
    c.restore();
  }
  line(outline, "#020000", 10);
  line(outline, "#00f400", 4.5);
  line(outline, "#064000", 1);
  medallion(c, layer.eye);

  // A line of tiny pearls follows the contour inside the gilded edge.
  const sampler = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "path",
  );
  sampler.setAttribute("d", layer.edge);
  const length = sampler.getTotalLength();
  for (let d = 4; d < length; d += 5) {
    const p = sampler.getPointAtLength(d),
      q = sampler.getPointAtLength(d + 1);
    const a = Math.atan2(q.y - p.y, q.x - p.x);
    c.fillStyle = "#00e681";
    c.beginPath();
    c.arc(
      p.x + Math.sin(a) * 6.8,
      p.y - Math.cos(a) * 6.8,
      0.89,
      0,
      2 * Math.PI,
    );
    c.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}
