import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { art, exhibits } from "./catalog.js";
import { roomDoors } from "./room-doors.js";
import { surfaceTexture } from "./architecture.js";

export function courtyard(
  scene,
  renderer,
  invalidate,
  economical = false,
  preview = false,
) {
  scene.background = new T.Color(0x211d19);
  scene.fog = new T.FogExp2(0x484443, 0.023);
  const studio = new RoomEnvironment(),
    generator = new T.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio, 0.045);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.47;
  studio.dispose();
  generator.dispose();
  const texture = new T.TextureLoader().load(
    art("travertine.webp"),
    invalidate,
  );
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(4, 2);
  const floorTiles = surfaceTexture(false);
  floorTiles.repeat.set(12, 12);
  const stone = new T.MeshStandardMaterial({
    color: 0x193235,
    map: texture,
    roughness: 0.62,
    bumpMap: texture,
    bumpScale: 0.035,
  });
  const basalt = new T.MeshStandardMaterial({
    color: 0x242427,
    roughness: 0.46,
    metalness: 0.14,
  });
  const paving = basalt.clone();
  paving.map = floorTiles;
  paving.bumpMap = floorTiles;
  paving.bumpScale = 0.034;
  // Soften the pool contact and throw light between the brass ribs without
  // adding a dynamic light for each slat of the clerestory.
  paving.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 lobbyPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlobbyPoint=(modelMatrix*vec4(position,1.)).xyz;",
      );
    shader.fragmentShader =
      "varying vec3 lobbyPoint;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec2 p=lobbyPoint.xz;
      float edge=length(p+vec2(0.,.45))-3.09;
      float stripe=smoothstep(.15,.33,abs(fract((p.y-.37*p.x)*1.27)-.5));
      float window=smoothstep(-4.,4.,p.x)*(1.-smoothstep(2.,5.,abs(p.y-.37*p.x)));
      outgoingLight*=.34+.46*smoothstep(0.,.66,edge);
      outgoingLight+=vec3(.32,.165,.066)*stripe*window;
      #include <opaque_fragment>
    `,
      );
  };
  const brass = new T.MeshStandardMaterial({
    color: 0xc38b51,
    metalness: 0.85,
    roughness: 0.25,
  });
  const champagne = new T.MeshStandardMaterial({
    color: 0xedd4a6,
    metalness: 0.85,
    roughness: 0.2,
  });
  const velvet = new T.MeshStandardMaterial({
    color: 0x823c29,
    roughness: 0.84,
  });
  const amber = new T.MeshBasicMaterial({
    color: new T.Color(1, 0.6, 0.25).multiplyScalar(2.0),
  });
  const alabaster = new T.MeshBasicMaterial({
    color: new T.Color(1, 0.75, 0.46).multiplyScalar(1.6),
    map: texture,
  });
  const cube = new T.BoxGeometry(),
    rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.095),
    circle = new T.CylinderGeometry(1, 1, 1, 96);
  const bounds = [];
  function box(x, y, z, w, h, d, material, geometry = cube) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  function batch(transforms, material, geometry = cube) {
    const mesh = new T.InstancedMesh(geometry, material, transforms.length),
      o = new T.Object3D();
    transforms.forEach(([x, y, z, w, h, d, rx = 0, ry = 0, rz = 0], i) => {
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.rotation.set(rx, ry, rz);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  function cylinder(x, y, z, r, h, m, wall = false) {
    const mesh = box(x, y, z, r, h, r, m, circle);
    if (wall) mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
  box(0, -0.12, 0, 18, 0.24, 19, paving);
  box(0, 4.1, -8.8, 17.4, 8.2, 0.42, stone);
  box(0, 4.1, 9.05, 17.4, 8.2, 0.4, stone);
  box(0, 8.1, 0, 17.4, 0.25, 19, stone);
  const brassRibs = [],
    darkRibs = [],
    lightStrips = [];
  for (const side of [-1, 1]) {
    box(side * 8.1, 4.1, 0, 0.3, 8.2, 19, stone);
    for (let i = 0; i < 25; i++) {
      const z = 7.9 - i * 0.65;
      brassRibs.push([side * 7.8, 4, z, 0.42, 8, 0.13]);
      if (i % 6 === 0)
        lightStrips.push([side * 7.56, 3.7, z, 0.028, 6.8, 0.055]);
    }
    for (let i = 0; i < 18; i++)
      darkRibs.push([side * (3.8 + i * 0.22), 4, -8.46, 0.095, 8, 0.16]);
  }
  for (let i = 0; i < 12; i++) {
    const z = 7 - i * 1.34;
    darkRibs.push([0, 7.8, z, 16, 0.35, 0.13]);
    if (i % 3 === 0) lightStrips.push([0, 7.6, z, 11, 0.035, 0.044]);
  }
  batch(brassRibs, brass);
  batch(darkRibs, basalt);
  batch(lightStrips, amber);
  // A recessed bank of backlit flutes casts a warm vertical rhythm behind the mobile.
  box(0, 3.8, -8.48, 7.7, 7.6, 0.09, alabaster);
  batch(
    Array.from({ length: 33 }, (_, i) => [
      (i - 16) * 0.24,
      3.82,
      -8.28,
      0.044,
      7.64,
      0.32,
      0,
      0.56,
    ]),
    brass,
  );
  box(0, 0.42, -8.14, 7.88, 0.84, 0.83, basalt);
  cylinder(0, 0.14, -0.45, 3.05, 0.28, brass);
  cylinder(0, 0.045, -0.45, 3.09, 0.042, amber);
  cylinder(0, 0.095, -0.45, 3.078, 0.045, basalt);
  const spots = [];
  for (let i = 0; i < 84; i++) {
    const a = (i * Math.PI) / 42;
    spots.push([
      3.48 * Math.sin(a),
      0.012,
      3.48 * Math.cos(a) - 0.45,
      0.016,
      0.02,
      i % 7 === 0 ? 0.38 : 0.12,
      0,
      a,
    ]);
  }
  batch(spots, champagne);
  const waterGeometry = new T.CircleGeometry(2.94, 96);
  const water = economical
    ? new T.Mesh(
        waterGeometry,
        new T.MeshStandardMaterial({
          color: 0x315353,
          metalness: 0.72,
          roughness: 0.19,
        }),
      )
    : new Reflector(waterGeometry, {
        clipBias: 0.005,
        color: 0x426362,
        textureWidth: 512,
        textureHeight: 512,
      });
  if (!economical) {
    const mat = water.material;
    mat.uniforms.waterTime = { value: 0 };
    mat.vertexShader =
      "varying vec2 surfacePoint;\n" +
      mat.vertexShader.replace(
        "vUv = textureMatrix",
        "surfacePoint = position.xy; vUv = textureMatrix",
      );
    mat.fragmentShader =
      "varying vec2 surfacePoint; uniform float waterTime;\n" +
      mat.fragmentShader.replace(
        "vec4 base = texture2DProj( tDiffuse, vUv );",
        "vec4 uv=vUv; uv.xy+=uv.w*.0018*vec2(sin(6.0*surfacePoint.y+waterTime),cos(5.0*surfacePoint.x-waterTime*.8)); vec4 base=texture2DProj(tDiffuse,uv);",
      );
    const reflect = water.onBeforeRender,
      lastView = new T.Matrix4();
    let lastReflection = 0;
    water.onBeforeRender = function (renderer, scene, camera, ...args) {
      const now = performance.now();
      if (lastView.equals(camera.matrixWorld) && now - lastReflection < 700)
        return;
      lastView.copy(camera.matrixWorld);
      lastReflection = now;
      reflect.call(this, renderer, scene, camera, ...args);
    };
  }
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.292, -0.45);
  scene.add(water);
  // Rectangles follow the round pool rim so the diagonal passages stay open.
  for (let i = 0; i < 12; i++) {
    const x = -3.05 + ((i + 0.5) * 6.1) / 12,
      z = Math.sqrt(3.05 ** 2 - x * x);
    bounds.push([x - 0.46, x + 0.46, -0.45 - z - 0.16, -0.45 + z + 0.16]);
  }
  for (const x of [-4.8, 4.8])
    for (const z of [-1.46]) {
      box(x, 0.26, z, 1.05, 0.52, 2.6, basalt, rounded);
      box(x, 0.59, z, 1.05, 0.22, 2.65, velvet, rounded);
      bounds.push([x - 0.72, x + 0.72, z - 1.53, z + 1.53]);
    }
  // Counterpoint: two interleaved banks of lacquered blades hung on tension cables.
  const vermilion = new T.MeshStandardMaterial({
    color: 0xe64316,
    metalness: 0.54,
    roughness: 0.29,
  });
  const midnight = new T.MeshStandardMaterial({
    color: 0x114952,
    metalness: 0.66,
    roughness: 0.24,
  });
  const ropes = [],
    facets = [],
    edges = [],
    backs = [],
    inlays = [];
  for (let i = 0; i < 39; i++) {
    const u = i / 38,
      a = (u - 0.5) * 2,
      x = a * 2.52;
    const crest = Math.sin(5.1 * u - 0.68);
    const y = 3.45 + crest * 0.88 - 0.5 * Math.sin(9 * u);
    const height =
      0.8 + Math.sin(Math.PI * u) * 2.03 + 0.48 * Math.cos(12.2 * u);
    const z = -1 + Math.sin(6 * u - 1.2) * 0.51;
    const angle = 1.15 * Math.cos(4 * u) - 0.24;
    facets.push([x, y, z, 0.1, height, 0.65, 0, angle]);
    edges.push([x, y - height * 0.5, z, 0.104, 0.045, 0.66, 0, angle]);
    const high = y + 0.5 * height;
    ropes.push([x, (high + 7.87) / 2, z, 0.009, 7.87 - high, 0.009]);
    const yin = 2.45 - 0.83 * crest + 0.4 * Math.cos(6 * u),
      length = 0.7 + 1.36 * Math.sin(u * Math.PI);
    const front = 0.36 - Math.sin(6 * u - 1.2) * 0.41;
    backs.push([x, yin, front, 0.085, length, 0.51, 0, -angle]);
    inlays.push([x, yin + length * 0.5, front, 0.092, 0.039, 0.52, 0, -angle]);
    ropes.push([
      x,
      (yin - length * 0.5 + 0.29) / 2,
      front,
      0.014,
      yin - length * 0.5 - 0.29,
      0.014,
    ]);
  }
  batch(ropes, champagne);
  batch(facets, vermilion);
  batch(edges, champagne);
  batch(backs, brass);
  batch(inlays, midnight);
  const doors = roomDoors(scene, exhibits, invalidate, preview);
  bounds.push(...doors.bounds);
  const ambient = new T.HemisphereLight(0xffedc6, 0x699294, 0.34);
  const sun = new T.DirectionalLight(0xffdcab, 2.65);
  sun.position.set(-5.8, 7.4, 3.8);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -10,
    right: 10,
    top: 10,
    bottom: -10,
  });
  sun.shadow.mapSize.set(economical ? 512 : 1024, economical ? 512 : 1024);
  sun.shadow.normalBias = 0.025;
  const cool = new T.PointLight(0x72dfee, 82, 16, 2);
  cool.position.set(5, 3, -3);
  const glow = new T.PointLight(0xffac63, 170, 18, 2);
  glow.position.set(-0.6, 3.9, -6);
  scene.add(ambient, sun, cool, glow);
  const portal = new T.Vector3(6.1, 1.4, -7.75);
  box(6.1, 1.4, -8.1, 1.75, 2.8, 0.3, brass);
  box(6.1, 1.42, -7.93, 1.5, 2.51, 0.05, basalt);
  box(6.1, 2.7, -7.89, 1.5, 0.04, 0.04, amber);
  return {
    waterTime(time) {
      if (!economical) water.material.uniforms.waterTime.value = time * 0.001;
    },
    blocks: bounds,
    targets: doors.targets,
    portal,
    dispose() {
      if (economical) water.material.dispose();
      else water.dispose();
      waterGeometry.dispose();
      doors.dispose();
      vermilion.dispose();
      midnight.dispose();
      texture.dispose();
      floorTiles.dispose();
      environment.dispose();
      sun.shadow.dispose();
      for (const g of [cube, rounded, circle]) g.dispose();
      for (const m of [
        stone,
        basalt,
        paving,
        brass,
        champagne,
        velvet,
        amber,
        alabaster,
      ])
        m.dispose();
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
      });
    },
  };
}
