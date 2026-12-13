import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { fitOut } from "./scenography.js";
import { art } from "./catalog.js";
import { wallLabel, labelTexture, mediaCover } from "./wall-label.js";
import { sizes, positions } from "./installation.js";
import { readBounded } from "./formats.js";

export function sculpture() {
  const points = [],
    indices = [];
  const rings = 150,
    sides = 24;
  for (let i = 0; i < rings; i++) {
    const a = (2 * Math.PI * i) / rings,
      twist = 1.5 * a + 0.4;
    for (let j = 0; j < sides; j++) {
      const b = (2 * Math.PI * j) / sides,
        l = 0.48 * Math.cos(b),
        h = 0.16 * Math.sin(b);
      const r =
        1.35 * (1 + 0.15 * Math.cos(3 * a + 0.4)) +
        l * Math.cos(twist) -
        h * Math.sin(twist);
      points.push(
        r * Math.cos(a),
        r * Math.sin(a),
        -0.42 * Math.sin(2 * a + 0.5) -
          l * Math.sin(twist) -
          h * Math.cos(twist),
      );
      const next = (i + 1) % rings,
        shift = i === rings - 1 ? sides / 2 : 0;
      const p = i * sides + j,
        q = next * sides + ((j + shift) % sides),
        s = i * sides + ((j + 1) % sides),
        t = next * sides + ((j + 1 + shift) % sides);
      indices.push(p, q, s, s, q, t);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function surfaceTexture(wood) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d"),
    image = ctx.createImageData(256, 256);
  let seed = 372;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const grain = wood
        ? 10 * Math.sin(x * 0.46 + Math.sin(y * 0.035) + 3 * Math.sin(x * 0.05))
        : 2 * Math.sin(x * 0.08 + y * 0.06);
      const joint = wood ? x % 64 < 1 : x < 1 || y < 1;
      const v = 219 + grain + (seed / 4294967296 - 0.5) * 22 - (joint ? 28 : 0);
      const i = 4 * (y * 256 + x);
      image.data.set([v, v, v, 255], i);
    }
  ctx.putImageData(image, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export function furnish(scene, renderer, r, isLive, invalidate, economical) {
  const roomScale = sizes[r.room_size] || 1;
  let building = true;
  const env = new RoomEnvironment(),
    generator = new T.PMREMGenerator(renderer),
    target = generator.fromScene(env, 0.04);
  scene.environment = target.texture;
  scene.environmentIntensity = 0.33;
  scene.fog = null;
  env.dispose();
  generator.dispose();
  const material = (color, roughness = 0.78, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const floorColors = { Madera: 0x926b50, Basalto: 0x323338, Piedra: 0x82796e };
  const floor = material(
    floorColors[r.finish] ?? floorColors.Piedra,
    0.52,
    0.09,
  );
  let woodFloor = r.finish === "Madera";
  floor.map = surfaceTexture(woodFloor);
  const wall = material(r.wall_color),
    slats = material(0x65503e, 0.62),
    dark = material(0x282927, 0.52, 0.15),
    stone = material(0xc5b7a0, 0.55);
  const unit = new T.BoxGeometry(1, 1, 1);
  const loader = new T.TextureLoader();
  for (const [surface, file] of [
    [wall, "formwork.webp"],
    [stone, "travertine.webp"],
  ]) {
    surface.map = loader.load(art(file), invalidate);
    surface.map.colorSpace = T.SRGBColorSpace;
    surface.map.anisotropy = Math.min(
      4,
      renderer.capabilities.getMaxAnisotropy(),
    );
  }
  // Soft contact shadows supplement the single baked-in-place directional shadow map.
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 128;
  const brush = stamp.getContext("2d"),
    shade = brush.createRadialGradient(64, 64, 4, 64, 64, 64);
  shade.addColorStop(0, "rgba(24,20,17,.68)");
  shade.addColorStop(0.55, "rgba(24,20,17,.48)");
  shade.addColorStop(1, "rgba(24,20,17,0)");
  brush.fillStyle = shade;
  brush.fillRect(0, 0, 128, 128);
  const contact = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(stamp),
    transparent: true,
    depthWrite: false,
  });
  function contactShadow(x, y, z, width, depth) {
    const p = new T.Mesh(new T.PlaneGeometry(width, depth), contact);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x * roomScale, y, z * roomScale);
    p.scale.set(roomScale, roomScale, 1);
    scene.add(p);
  }
  function box(x, y, z, w, h, d, mat) {
    const mesh = new T.Mesh(unit, mat);
    const scale = building ? roomScale : 1;
    mesh.position.set(x * scale, y, z * scale);
    mesh.scale.set(w * scale, h, d * scale);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  function repeats(list, mat) {
    const mesh = new T.InstancedMesh(unit, mat, list.length),
      o = new T.Object3D();
    list.forEach(([x, y, z, w, h, d], i) => {
      o.position.set(x * roomScale, y, z * roomScale);
      o.scale.set(w * roomScale, h, d * roomScale);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  box(0, -0.15, 0, 16, 0.3, 18, floor);
  box(0, 3, -9, 16, 6, 0.3, wall);
  box(-8, 3, 0, 0.28, 6, 18, wall);
  box(0, 3, 9, 16, 6, 0.28, wall);
  box(8, 0.45, 0, 0.3, 0.9, 18, wall);
  box(8, 5.5, 0, 0.3, 1, 18, wall);
  box(0, 6.1, 0, 16, 0.2, 18, material(0x38312c));
  repeats(
    Array.from({ length: 11 }, (_, i) => [
      0,
      5.78,
      -8.5 + i * 1.7,
      15.9,
      0.28,
      0.18,
    ]),
    material(0x4c382b, 0.82),
  );
  repeats(
    Array.from({ length: 10 }, (_, i) => [
      7.96,
      3,
      -8.6 + i * 1.9,
      0.33,
      6,
      0.16,
    ]),
    dark,
  );
  const glow = new T.MeshBasicMaterial({ color: 0xffecd2 });
  const portal = material(0x796343, 0.38, 0.42);
  box(5.55, 1.43, -8.76, 1.68, 2.86, 0.18, dark);
  box(5.55, 1.42, -8.65, 1.59, 2.79, 0.05, slats);
  box(6.13, 1.14, -8.58, 0.045, 0.27, 0.09, portal);
  for (const x of [4.69, 6.41]) box(x, 1.45, -8.62, 0.055, 2.9, 0.08, portal);
  box(5.55, 2.92, -8.62, 1.77, 0.055, 0.08, portal);
  repeats(
    Array.from({ length: 8 }, (_, i) => [
      -6.7 + i * 1.9,
      5.95,
      -0.3,
      0.045,
      0.05,
      14,
    ]),
    glow,
  );
  // The daylight backdrop sits behind the glass and must not occlude the sun.
  box(
    8.24,
    3,
    0,
    0.08,
    5.2,
    18,
    new T.MeshBasicMaterial({ color: 0xded5c1 }),
  ).castShadow = false;
  const sun = new T.DirectionalLight(0xffe3bf, 4.4);
  sun.position.set(14, 8.4, 5);
  sun.target.position.set(-2, 0, -2);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 13,
    bottom: -13,
    near: 0.2,
    far: 42,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target, new T.HemisphereLight(0xe6efff, 0x725132, 0.61));
  const blocks = [];
  box(4.1, 0.56, 1.8, 1.1, 0.14, 3.9, slats);
  contactShadow(4.1, 0.012, 1.8, 2.1, 5.4);
  box(4.1, 0.26, 0.45, 0.76, 0.52, 0.18, dark);
  box(4.1, 0.26, 3.15, 0.76, 0.52, 0.18, dark);
  blocks.push([3.3, 4.95, -0.45, 4].map((v) => v * roomScale));
  const finish = fitOut(scene, "studio", renderer, economical, roomScale);
  building = false;
  const works = r.works.filter((w) => w.ready !== false).slice(0, 8);
  let bright = wall.color.getHSL({}).l > 0.3;
  const targets = [],
    models = [],
    images = [],
    direction = new T.Vector3(),
    toward = new T.Vector3(),
    loading = new AbortController();
  works.forEach((w, i) => {
    const [x, z, yaw] = positions[w.slot ? w.slot - 1 : i],
      group = new T.Group();
    scene.add(group);
    group.position.set(x * roomScale, 2.2, z * roomScale);
    group.rotation.y = yaw;
    const plate = wallLabel(w, r.label_style, bright);
    if (plate) {
      plate.position.set(0.98, -1.34, 0.09);
      group.add(plate);
    }
    if (w.type === "model") {
      group.visible = false;
      const target = {
        group,
        frame: group,
        work: w,
        plate,
        angle: w.orientation || 0,
      };
      targets.push(target);
      models.push({ group, target, work: w, started: false });
      return;
    }
    const picture = w.type === "image";
    const video = w.type === "video";
    const rim = picture || video ? new T.Mesh(unit, dark) : null;
    if (rim) {
      rim.castShadow = true;
      group.add(rim);
    }
    const mat = picture
      ? new T.Mesh(new T.PlaneGeometry(1, 1), material(0xe2d9c4))
      : null;
    if (mat) {
      mat.position.z = 0.065;
      group.add(mat);
    }
    const face = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ toneMapped: false, fog: false }),
    );
    face.position.z = w.type === "audio" ? 0.12 : 0.074;
    group.add(face);
    group.visible = !picture;
    const install = (tex) => {
      if (!isLive()) {
        tex.dispose();
        return;
      }
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      face.material.map?.dispose();
      const ar = tex.image.width / tex.image.height;
      const width = Math.min(3.12, 2.06 * ar);
      const height = width / ar;
      face.scale.set(width, height, 1);
      const border = picture ? 0.16 : video ? 0.065 : 0;
      if (rim)
        rim.scale.set(
          width + border * 2 + 0.06,
          height + border * 2 + 0.06,
          0.12,
        );
      if (mat) mat.scale.set(width + border * 2, height + border * 2, 1);
      if (plate) {
        plate.position.x = width / 2 - 0.59;
        plate.position.y = -(height / 2 + border + 0.24);
      }
      face.material.map = tex;
      face.material.needsUpdate = true;
      group.visible = true;
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    };
    if (picture) {
      images.push({
        group,
        work: w,
        install,
        busy: false,
        preview: false,
        full: false,
      });
    } else {
      install(mediaCover(w));
    }
    if (w.type === "audio") {
      const shelf = new T.Mesh(new T.BoxGeometry(3.37, 0.075, 0.36), slats);
      shelf.position.set(0, -face.scale.y / 2 - 0.042, 0.06);
      group.add(shelf);
      if (plate) plate.position.y = -face.scale.y / 2 - 0.31;
    }
    targets.push({ group, frame: rim || face, work: w, plate });
  });
  let activeImages = 0,
    modelLoading = false;
  function updateFootprint(target) {
    const center = target.group.localToWorld(new T.Vector3(0, 0, 1.12));
    target.bounds.splice(
      0,
      4,
      center.x - 1.12,
      center.x + 1.12,
      center.z - 1.12,
      center.z + 1.12,
    );
  }
  return {
    blocks,
    targets,
    moveMount(id, slot) {
      const target = targets.find((item) => item.work.id === id);
      if (!target) return;
      const [x, z, yaw] = positions[slot - 1];
      target.group.position.set(x * roomScale, 2.2, z * roomScale);
      target.group.rotation.y = yaw;
      if (target.bounds) updateFootprint(target);
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    },
    turnMount(id, angle) {
      const target = targets.find((item) => item.work.id === id);
      if (!target || target.work.type !== "model") return;
      target.angle = angle;
      if (target.frame !== target.group)
        target.frame.rotation.y = T.MathUtils.degToRad(angle);
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    },
    setWallColor(color) {
      wall.color.set(color);
      const next = wall.color.getHSL({}).l > 0.3;
      if (next !== bright && r.label_style !== "paper") {
        for (const { plate, work } of targets) {
          if (!plate) continue;
          plate.material.map.dispose();
          plate.material.map = labelTexture(work, r.label_style, next);
        }
      }
      bright = next;
      invalidate();
    },
    setFinish(finish) {
      floor.color.set(floorColors[finish]);
      const wood = finish === "Madera";
      if (wood !== woodFloor) {
        floor.map.dispose();
        floor.map = surfaceTexture(wood);
        woodFloor = wood;
      }
      invalidate();
    },
    scale: roomScale,
    portal: new T.Vector3(5.55 * roomScale, 1.4, -8.35 * roomScale),
    approach(position, camera) {
      camera.getWorldDirection(direction);
      for (const image of images) {
        if (activeImages >= 2) break;
        if (image.busy || image.full) continue;
        toward.subVectors(image.group.position, position);
        const distance = toward.length();
        if (distance > 4.9 && toward.normalize().dot(direction) < 0.28)
          continue;
        const work = image.work;
        const high =
          !work.preview ||
          distance < (navigator.connection?.saveData ? 4 : 8) ||
          (!image.preview && r.demo);
        if (!high && image.preview) continue;
        image.busy = true;
        activeImages++;
        const finishLoad = () => {
          activeImages--;
          image.busy = false;
        };
        loader.load(
          high ? work.url : work.preview,
          (tex) => {
            finishLoad();
            image.full = high;
            image.preview = true;
            image.install(tex);
          },
          undefined,
          () => {
            finishLoad();
            // The preview and the full asset can fail independently.
            if (!high) image.work = { ...work, preview: null };
            else {
              image.full = true;
              if (!image.preview && work.preview && isLive())
                loader.load(work.preview, image.install);
            }
          },
        );
      }
      for (const m of models)
        if (
          !modelLoading &&
          !m.started &&
          (m.group.position.distanceToSquared(position) < 26 ||
            toward
              .subVectors(m.group.position, position)
              .normalize()
              .dot(direction) > 0.64)
        ) {
          modelLoading = true;
          m.started = true;
          void Promise.all([
            import("./model-view.js"),
            readBounded(m.work.url, 2340008, loading.signal),
          ])
            .then(([module, data]) => {
              if (!isLive()) return;
              const item = new T.Mesh(
                module.geometryFrom(data),
                new T.MeshStandardMaterial({
                  vertexColors: true,
                  roughness: 0.65,
                  side: T.DoubleSide,
                }),
              );
              item.castShadow = item.receiveShadow = true;
              renderer.shadowMap.needsUpdate = true;
              item.scale.setScalar(0.82);
              item.rotation.y = T.MathUtils.degToRad(m.target.angle);
              item.geometry.computeBoundingBox();
              item.position.set(
                0,
                1.081 -
                  m.group.position.y -
                  item.geometry.boundingBox.min.y * 0.82,
                1.12,
              );
              m.group.add(item);
              const plinth = new T.Mesh(unit, stone);
              plinth.scale.set(1.84, 1.08, 1.84);
              plinth.position.set(0, 0.54 - m.group.position.y, 1.12);
              plinth.castShadow = plinth.receiveShadow = true;
              m.group.add(plinth);
              m.target.bounds = [];
              updateFootprint(m.target);
              blocks.push(m.target.bounds);
              m.target.frame = item;
              m.group.visible = true;
              invalidate();
            })
            .catch(() => {})
            .finally(() => {
              modelLoading = false;
            });
        }
    },
    dispose: () => {
      loading.abort();
      finish.dispose();
      target.dispose();
      const geo = new Set(),
        mats = new Set(),
        textures = new Set();
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry) geo.add(o.geometry);
        if (o.material) {
          for (const m of [].concat(o.material)) {
            mats.add(m);
            if (m.map) textures.add(m.map);
          }
        }
      });
      for (const t of textures) t.dispose();
      for (const m of mats) m.dispose();
      for (const g of geo) g.dispose();
      sun.shadow.dispose();
    },
  };
}
