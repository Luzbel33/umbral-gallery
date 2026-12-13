import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { art } from "./catalog.js";

// Share one low-resolution reflection across all the joints in a stone floor.
// Static views can reuse it while the record or dust continues moving.
function polishedFloor(root, scale, strength) {
  const mirror = new Reflector(new T.PlaneGeometry(16 * scale, 18 * scale), {
    clipBias: 0.004,
    textureWidth: 640,
    textureHeight: 384,
    multisample: 0,
  });
  mirror.position.y = 0.009;
  mirror.rotation.x = -Math.PI / 2;
  const mat = mirror.material;
  mat.transparent = true;
  mat.depthWrite = false;
  mat.toneMapped = false;
  mat.uniforms.strength = { value: strength };
  mat.vertexShader =
    "varying vec2 stage;\n" +
    mat.vertexShader.replace(
      "vUv = textureMatrix",
      "stage = position.xy; vUv = textureMatrix",
    );
  mat.fragmentShader =
    `
    varying vec2 stage;
    uniform float strength;
    ` +
    mat.fragmentShader.replace(
      /vec4 base = texture2DProj[^]*?#include <tonemapping_fragment>/,
      `
      vec2 p = stage * vec2(.62,.82);
      vec2 st = abs(fract(p+.5)-.5)/max(fwidth(p),vec2(.0001));
      float seam = 1.-smoothstep(.05,.85,min(st.x,st.y));
      float grain = fract(sin(dot(floor(stage*115.),vec2(50.18,3.98)))*3412.453);
      vec2 uv = vUv.xy/vUv.w;
      vec2 blur = vec2(.002, .009+.005*grain);
      vec3 reflected = texture2D(tDiffuse,uv).rgb * .24;
      for(int i=1; i<=4;i++) {
        vec2 d = blur * vec2(sin(float(i)*11.),float(i)*.54);
        reflected += .095 * (texture2D(tDiffuse,uv+d).rgb+texture2D(tDiffuse,uv-d).rgb);
      }
      float alpha = strength * (.8+.22*grain) + seam*.12;
      gl_FragColor = vec4(reflected * (1.-.87*seam),alpha);
    `,
    );
  let last = -Infinity;
  const view = new T.Matrix4(),
    projection = new T.Matrix4(),
    reflect = mirror.onBeforeRender;
  mirror.onBeforeRender = function (renderer, scene, camera, ...args) {
    const time = performance.now();
    if (
      view.equals(camera.matrixWorld) &&
      projection.equals(camera.projectionMatrix) &&
      time - last < 650
    )
      return;
    view.copy(camera.matrixWorld);
    projection.copy(camera.projectionMatrix);
    last = time;
    reflect.call(this, renderer, scene, camera, ...args);
  };
  root.add(mirror);
  return mirror;
}

// Give the low-frequency Cycles light atlas a second, room-scale material pass.
// This is applied only to the building, never to a print, screen or avatar.
const finishes = {
  estratos: [0.54, 0.51, 0.48],
  frecuencia: [0.55, 0.61, 0.76],
  intervalos: [0.23, 0.14, 0.16],
  orbital: [0.41, 0.36, 0.3],
};
function lightAtlas(material, room, grain) {
  material.color.setRGB(...finishes[room]);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain };
    shader.vertexShader =
      "varying vec3 venue;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n venue = (modelMatrix*vec4(position,1.)).xyz;",
      );
    shader.fragmentShader =
      "varying vec3 venue; uniform sampler2D grain;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        #include <map_fragment>
        vec3 p=venue;
        float depth=min(7.94-abs(p.x),8.97-abs(p.z));
        bool floorPlane=p.y<.012;
        vec2 st=floorPlane ? p.xz : vec2(p.x+p.z,p.y);
        float grainLevel=texture2D(grain, st*vec2(.22,.55)).g;
        float v=floorPlane?depth:min(p.y,6.-p.y);
        diffuseColor.rgb*= (.58+.42*smoothstep(0.,1.2,v))*(.62+.56*grainLevel);
        diffuseColor.rgb*= smoothstep(-.7,.4,depth)+.18;
        if(floorPlane){
          diffuseColor.rgb *= ${room === "intervalos" ? ".34" : ".72"};
          ${
            room === "estratos"
              ? `
            float strip = abs(fract((p.z-.52*p.x)*1.36)-.5);
            float light = smoothstep(-5.,3.,p.x)*(1.-smoothstep(5.3,6.3,abs(p.z-.52*p.x+2.)));
            diffuseColor.rgb*=.63;
            diffuseColor.rgb+=vec3(.86,.58,.30)*smoothstep(.05,.16,strip)*light;`
              : ""
          }
        }
        ${
          room === "estratos"
            ? `
          if(!floorPlane && p.z < -8.86) {
            float offset = mod(p.x+2.43,4.86)-2.43;
            float beam = 1.-smoothstep(0.,1.1,length(vec2(offset/(1.25+.25*(5.-p.y)),(p.y-3.1)*.27)));
            diffuseColor.rgb*=vec3(.45,.49,.55)+vec3(1.04,.88,.75)*beam;
            // Occlusion from the projecting frame, with a soft downward offset.
            vec2 border=abs(vec2(offset,p.y-2.51))-vec2(1.81,1.71);
            diffuseColor.rgb*=.35+.65*smoothstep(0.,.25,max(border.x,border.y));
          }
          if(p.y>5.45)diffuseColor.rgb*=.55;
          if(p.x < -7.7){
            float window=1.-smoothstep(1.55,1.95,abs(p.y-2.+.28*p.z));
            diffuseColor.rgb+=vec3(.34,.19,.083)*window*smoothstep(.05,.15,abs(fract(p.z*1.34)-.5));
          }`
            : ""
        }
        ${
          room === "orbital"
            ? `
          if (depth<.25 && p.y>.012 && p.y<5.95)
            diffuseColor.rgb *= vec3(.044,.115,.195);
          if(p.y>5.42)diffuseColor.rgb*=vec3(.093,.117,.16);
          if(floorPlane){
            float pool=1.-smoothstep(1.6,5.3,length(vec2(p.x*.91,p.z+1.)));
            diffuseColor.rgb*=vec3(.085,.12,.19)+pool*vec3(.76,.64,.47);
          }
          if(p.z< -8.75 && !floorPlane){
            float wash=max(0.,1.-length(vec2(.14*p.x,.27*(p.y-2.8))));
            diffuseColor.rgb+=vec3(.09,.29,.31)*wash*wash;
          }
          if(p.y>.44 && p.y<.48 && abs(p.x)<1.96 && abs(p.z+1.)<1.38){
            vec2 foot=(p.xz-vec2(-.13,-.82))*vec2(.84,1.92);
            diffuseColor.rgb*=1.-.89*exp(-dot(foot,foot)*1.6);
          }
          if (p.y<.54 && depth>4.) diffuseColor.rgb *= .74;`
            : ""
        }
        ${
          room === "frecuencia"
            ? `
          if (p.z< -7.){
            float band=1.-smoothstep(.2,2.94,abs(p.y-3.12));
            diffuseColor.rgb*=vec3(.2,.38,.78)*(.34+band*.75);
            diffuseColor.rgb+=vec3(.024,.072,.25)*band*band;
          }
          if(floorPlane){
            vec2 d=max(abs(p.xz-vec2(0.,-4.9))-vec2(1.86,.75),0.);
            float spill=1.-smoothstep(0.,.95,length(d));
            diffuseColor.rgb*=.24+.52*smoothstep(0.,.4,spill);
            diffuseColor.rgb+=vec3(.30,.12,.025)*spill*(1.-spill);
          }
          if(p.y>5.2)diffuseColor.rgb*=.29;
          if (p.z> -6.8 && depth>1.2 && p.y>.04) diffuseColor.rgb*=vec3(1.47,1.13,.92);`
            : ""
        }
        ${
          room === "intervalos"
            ? `
          if(floorPlane){
            float path=1.-smoothstep(1.9,2.7,abs(p.x));
            float cone=1.-smoothstep(.5,4.,abs(p.x));
            diffuseColor.rgb*=.23+.48*path;
            diffuseColor.rgb+=vec3(.13,.045,.02)*cone*max(0.,-p.z*.12);
            diffuseColor.rgb+=vec3(.085,.027,.008)*(1.-smoothstep(.01,.45,abs(abs(p.x)-2.26)));
          }
          if(abs(p.x)>7.18 && p.y>.02){
            float curtain=1.-smoothstep(0.,1.76,abs(mod(p.z+1.72,3.44)-1.72));
            diffuseColor.rgb*=.26+.98*curtain*(1.-smoothstep(1.,3.1,abs(p.y-2.)));
          }
          if(p.y>5.5)diffuseColor.rgb*=.26;
        `
            : ""
        }
      `,
      );
  };
  material.customProgramCacheKey = () => room;
}

export function fitOut(parent, room, renderer, economical, scale = 1) {
  const group = new T.Group();
  parent.add(group);
  const studio = room === "studio",
    cinema = room === "intervalos",
    orbit = room === "orbital";
  const reflection =
    economical || cinema
      ? null
      : polishedFloor(group, scale, studio ? 0.21 : orbit ? 0.32 : 0.19);
  const grain = studio
    ? null
    : new T.TextureLoader().load(art("travertine.webp"));
  if (grain) grain.wrapS = grain.wrapT = T.RepeatWrapping;
  const unit = new T.BoxGeometry(),
    black = 0x191816,
    warm = 0xffdfb1;
  const batches = new Map(),
    meters = [];
  function box(x, y, z, w, h, d, color) {
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color).push([x, y, z, w, h, d]);
  }
  // Inset coves, a shadow reveal, and a continuous brass datum unify the rooms.
  for (const side of [-1, 1]) {
    const x = side * 7.77;
    box(x, 5.64, 0, 0.35, 0.31, 17.7, black);
    box(
      x - side * 0.12,
      5.47,
      0,
      0.042,
      0.025,
      17.64,
      cinema ? 0xe3734c : warm,
    );
    box(x, 0.09, 0, 0.24, 0.18, 17.68, black);
    box(x - side * 0.124, 0.15, 0, 0.008, 0.013, 17.64, 0xab7c4b);
    box(side * 4.4, 0.07, 8.78, 6.8, 0.14, 0.12, black);
    if (side === 1) {
      box(
        studio ? -1.57 : 0,
        0.07,
        -8.77,
        studio ? 12.45 : 15.64,
        0.14,
        0.1,
        black,
      );
      if (studio) box(7.15, 0.07, -8.77, 1.36, 0.14, 0.1, black);
    }
  }
  if (room === "estratos" || studio) {
    const xs = studio ? [-3.1, 2.4] : [-4.86, 0, 4.86];
    for (const z of [-6.65, 0, 6.65]) {
      box(0, 5.46, z, 15.42, 0.065, 0.071, black);
      for (const x of xs) {
        box(x, 5.34, z, 0.04, 0.22, 0.04, black);
        box(x, 5.18, z, 0.18, 0.21, 0.18, black);
        box(x, 5.065, z, 0.14, 0.012, 0.14, warm);
      }
    }
    if (!studio) {
      for (const x of xs) {
        for (const offset of [-1, 1]) {
          box(x + offset * 1.758, 2.63, -8.602, 0.064, 3.38, 0.084, black);
          box(x, 2.63 + offset * 1.66, -8.602, 3.54, 0.062, 0.084, black);
        }
      }
    }
    for (let i = 0; i < 62; i++)
      box(
        0,
        5.66,
        -8.6 + i * 0.28,
        15.49,
        0.24,
        0.092,
        i % 4 === 1 ? 0x584130 : 0x493524,
      );
    for (let i = 0; i < 10; i++) {
      box(0, 5.84, -7.8 + i * 1.7, 15.45, 0.03, 0.046, warm);
    }
    const trims = studio ? [-7.35, 6.92] : [-7.24, 7.24];
    for (const x of trims) {
      for (let i = 0; i < 8; i++)
        box(
          x + (i - 3.5) * 0.12,
          2.84,
          -8.71,
          0.062,
          5.48,
          0.14,
          i % 2 ? 0x644932 : 0x513622,
        );
    }
  }
  if (orbit) {
    // Offset fins form a fan of light behind the bronze without drawing on its silhouette.
    for (let i = -18; i <= 18; i++) {
      const y = 2.86 + 1.68 * (1 - Math.abs(i) / 18);
      const height = 1.48 + 0.073 * Math.abs(i);
      box(i * 0.174, y, -8.7, 0.103, height, 0.19, 0x1e4549);
      box(i * 0.174, y - height / 2, -8.6, 0.104, 0.038, 0.04, 0xffbc77);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 34; i++)
        box(
          side * (3.39 + i * 0.13),
          2.82,
          -8.63,
          0.058,
          5.62,
          0.22,
          i % 7 === 0 ? 0xc99c62 : 0x352b26,
        );
      for (let i = 0; i < 10; i++) {
        const z = -7.65 + i * 1.72;
        box(side * 7.72, 2.8, z, 0.25, 5.4, 0.07, 0x362b21);
        box(side * 7.585, 2.8, z, 0.02, 5.4, 0.018, 0xf5c689);
      }
    }
    box(0, 0.045, -1, 3.96, 0.086, 2.81, black);
    box(0, 0.099, -1, 3.94, 0.018, 2.79, 0xffd39a);
  }
  if (cinema) {
    for (const side of [-1, 1])
      for (let i = -2; i <= 2; i++) {
        const z = 3.44 * i;
        box(side * 7.39, 2.28, z, 0.28, 1.26, 0.29, black);
        box(side * 7.229, 2.28, z, 0.046, 0.99, 0.18, 0xffac66);
      }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 20; i++)
        box(side * 2.26, 0.018, -7.9 + 0.83 * i, 0.026, 0.016, 0.66, 0xff995b);
      box(side * 5.06, 3, -8.37, 0.034, 4.5, 0.036, warm);
      box(0, 3 + 2.235 * side, -8.37, 10.14, 0.03, 0.036, 0xb25b36);
    }
    const poster = new T.TextureLoader().load(art("intervalos.webp"));
    poster.colorSpace = T.SRGBColorSpace;
    const screen = new T.Mesh(
      new T.PlaneGeometry(6.06, 4.04),
      new T.MeshBasicMaterial({ map: poster, toneMapped: false }),
    );
    screen.position.set(0, 3, -8.4);
    group.add(screen);
  }
  if (room === "frecuencia") {
    // The diffusing fins sit behind the turntable and stereo pair.
    for (let i = 0; i < 53; i++) {
      const x = (i - 26) * 0.184,
        h =
          0.14 +
          1.13 *
            Math.exp(-x * x * 0.12) *
            (0.64 + 0.36 * Math.cos(x * 6.3)) *
            (0.85 + 0.15 * Math.sin(x * 14));
      box(x, 3.12, -7.63, 0.036, h, 0.058, i % 4 === 0 ? 0xffbb79 : 0xffe7c5);
    }
    for (const x of [-7.58, 7.58])
      box(x, 2.9, -6.37, 0.04, 5.2, 0.046, 0xffb475);
  }
  const temp = new T.Object3D();
  for (const [color, items] of batches) {
    const finish = new T.MeshBasicMaterial({ color, toneMapped: false });
    if (color < 0xab0000) {
      finish.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying float facing;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `
          #include <begin_vertex>
          facing=.44+.35*normal.y+.37*normal.z+.23*normal.x+.17*cos(instanceMatrix[3].x*2.36+instanceMatrix[3].z);
        `,
          );
        shader.fragmentShader =
          "varying float facing;\n" +
          shader.fragmentShader.replace(
            "#include <color_fragment>",
            "#include <color_fragment>\n diffuseColor.rgb*=max(facing,.12);",
          );
      };
    }
    const batch = new T.InstancedMesh(unit, finish, items.length);
    items.forEach(([x, y, z, w, h, d], i) => {
      temp.position.set(x * scale, y, z * scale);
      temp.scale.set(w * scale, h, d * scale);
      temp.updateMatrix();
      batch.setMatrixAt(i, temp.matrix);
    });
    group.add(batch);
    if (room === "frecuencia" && (color === 0xffbb79 || color === 0xffe7c5))
      meters.push({ batch, items });
  }
  return {
    light(material) {
      lightAtlas(material, room, grain);
    },
    spectrum(values) {
      for (const { batch, items } of meters) {
        items.forEach(([x, y, z, w, h, d], i) => {
          const bin = Math.floor(2 + Math.abs(x) * 9);
          temp.position.set(x, y, z);
          temp.scale.set(
            w,
            values ? 0.08 + h * 0.3 + (1.18 * values[bin]) / 255 : h,
            d,
          );
          temp.updateMatrix();
          batch.setMatrixAt(i, temp.matrix);
        });
        batch.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      reflection?.dispose();
      grain?.dispose();
      group.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
        o.geometry?.dispose();
      });
      group.removeFromParent();
    },
  };
}
