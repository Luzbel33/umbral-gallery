import * as T from "three";
import { t } from "./i18n.js";

// These are physical wayfinding panels. The texture and the hit surface share
// one plane, so walking around a panel can't activate the one behind it.
export function roomDoors(scene, rooms, invalidate, preview) {
  const targets = [],
    bounds = [],
    materials = [],
    maps = [];
  const slab = new T.BoxGeometry(2.74, 3.98, 0.22);
  const face = new T.PlaneGeometry(2.59, 3.8);
  const metal = new T.MeshStandardMaterial({
    color: 0xae7849,
    metalness: 0.76,
    roughness: 0.3,
  });
  const root = new T.Group();
  let closed = false;
  scene.add(root);
  rooms
    .filter((r) => r.curated)
    .forEach((room, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const group = new T.Group();
      group.position.set(5.32 * side, 2, i < 2 ? -4.93 : 2.1);
      group.rotation.y = -side * (i < 2 ? 0.54 : 0.79);
      const casing = new T.Mesh(slab, metal);
      casing.castShadow = true;
      group.add(casing);
      const c = document.createElement("canvas");
      c.width = preview ? 384 : 768;
      c.height = preview ? 564 : 1128;
      const ctx = c.getContext("2d");
      ctx.scale(c.width / 768, c.height / 1128);
      ctx.fillStyle = "#1a1918";
      ctx.fillRect(0, 0, 768, 1128);
      ctx.fillStyle = "#ffb570";
      ctx.font = "bold 40px monospace";
      ctx.fillText(
        "0" + (i + 1) + "   /   " + t(room.category).toUpperCase(),
        44,
        902,
      );
      ctx.fillStyle = "#fffaf1";
      ctx.font = "bold 82px Arial";
      ctx.fillText(room.title, 40, 1027, 686);
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      const finish = new T.MeshBasicMaterial({ map, toneMapped: false });
      const frame = new T.Mesh(face, finish);
      frame.position.z = 0.117;
      group.add(frame);
      root.add(group);
      materials.push(finish);
      maps.push(map);
      const img = new Image();
      img.onload = () => {
        if (closed) return;
        const size = Math.min(img.width, img.height);
        ctx.drawImage(
          img,
          (img.width - size) * 0.5,
          (img.height - size) * 0.5,
          size,
          size,
          0,
          0,
          768,
          768,
        );
        map.needsUpdate = true;
        invalidate();
      };
      img.src = preview ? room.thumb : room.cover;
      targets.push({
        frame,
        group,
        work: { title: room.title, destination: room.id },
      });
      const x = group.position.x,
        z = group.position.z;
      bounds.push([x - 1.34, x + 1.34, z - 1.2, z + 1.2]);
    });
  return {
    targets,
    bounds,
    dispose() {
      closed = true;
      root.removeFromParent();
      for (const resource of [slab, face, metal, ...materials, ...maps])
        resource.dispose();
    },
  };
}
