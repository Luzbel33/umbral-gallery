import * as T from "three";
import { art } from "./catalog.js";

// The reflection is an analytic studio with strip lights, dark flags and a
// photographic wall. It stays fixed when the visitor turns the object.
const vertexShader = `
  varying vec3 viewRay, normalEye;
  varying vec2 st;
  uniform float time;
  uniform int kind;
  vec3 deform(vec3 p) {
    float a=time*.44;
    float flow=sin(4.*p.y+a)*.058+sin(5.*p.x+1.5*a)*.048;
    float twist=.29*sin(2.7*p.y-a)+.11*cos(4.*p.x+a);
    p.xz=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*p.xz;
    return p+vec3(flow,.075*sin(p.x*3.2-a)*cos(p.z*4.),.07*cos(4.*p.y+a));
  }
  void main(){
    vec3 p=position,n=normal;
    if(kind==0) {
      vec3 u=normalize(cross(n,abs(n.z)<.99?vec3(0,0,1):vec3(0,1,0)));
      vec3 v=cross(n,u);
      p=deform(position);
      n=normalize(cross(deform(position+.003*u)-p,deform(position+.003*v)-p));
    }
    vec4 pos=modelViewMatrix*vec4(p,1.);
    viewRay=pos.xyz;normalEye=normalMatrix*n;st=uv;
    gl_Position=projectionMatrix*pos;
  }`;
const fragmentShader = `
  varying vec3 viewRay, normalEye;
  varying vec2 st;
  uniform sampler2D panorama;
  uniform sampler2D label;
  uniform int kind;
  uniform float time;
  float band(float x,float a,float b,float w){
    return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));
  }
  vec3 studio(vec3 r,vec3 n) {
    float y=r.y+.16*r.x-.10*r.z;
    vec3 c=mix(vec3(.075,.08,.092),vec3(.99,.985,.96),smoothstep(-.19,.74,y));
    c=mix(c,vec3(.90,.90,.915),smoothstep(.14,.92,-y));
    c*=1.-.63*band(y-.15*r.x,-.89,-.61,.16)*smoothstep(-.75,.65,r.z);
    c*=1.-.92*band(r.x+.27*r.z,-.78,-.32,.054)*smoothstep(.04,.24,y);
    c*=1.-.98*band(y+.13*r.z,.62,.75,.009)*smoothstep(0.,.46,r.x);
    c*=1.-.90*band(y,-.41,-.35,.009);
    c+=vec3(1.,.98,.96)*band(y,.05,.18,.01)*smoothstep(-.73,-.38,r.z);
    c+=vec3(.87,.89,.99)*band(r.z-.3*r.x,.44,.50,.01);
    c+=vec3(.82,.88,.97)*band(r.x,.79,.90,.02);
    c+=.44*band(y,-.13,-.1,.008);
    if(kind==0||kind==4){
      vec2 q=vec2(.5+.47*r.x,.47-.58*r.y+.12*r.z);
      vec3 print=texture2D(panorama,q).rgb;
      float pool=band(y-.18*r.z,-.43,.06,.055);
      c=mix(c,print*vec3(.8,.99,1.26),pool*.75);
      c+=vec3(1.,.21,.036)*band(r.x+.21*r.y,-.99,-.87,.018);
      c+=vec3(1.,.18,.02)*band(y-.14*r.x,-.47,-.44,.008);
      c+=vec3(.019,.2,.5)*band(r.z+.2*r.x,-.8,-.72,.044);
      c+=vec3(.035,.078,.14)*smoothstep(.4,1.,r.y);
    }
    return c*.94+.024;
  }
  void main(){
    vec3 n=normalize(normalEye);
    vec3 eye=normalize(-viewRay);
    if(dot(n,eye)<0.) n=-n;
    vec3 r=reflect(-eye,n);
    vec3 c=studio(r,n);
    if(kind==1) {
      float radius=st.x;
      float a=st.y*6.283185;
      if(radius<.067) discard;
      float s=sin(a+time*.27+.5*r.x);
      float flash=pow(abs(s),17.);
      float sheen=sin(radius*750.)*.02+.086*flash;
      vec3 hue=.56+.42*cos(vec3(1.,3.,5.)+radius*35.+a*5.);
      c=vec3(.05,.047,.06)+sheen+.036*sin(radius*104.)+flash*(.21+.2*hue)+.16*c;
      if(radius<.352)c=texture2D(label,vec2(cos(a),sin(a))*radius*1.415+.5).rgb;
      if(radius>.982||abs(radius-.36)<.006)c=vec3(.032,.025,.052);
    }
    if(kind==2) {
      c*=vec3(1.22,.73,.37);
      c+=vec3(.14,.049,.021);
      c+=.27*pow(max(0.,dot(r,normalize(vec3(.5,.8,.2)))),9.);
    }
    if(kind==3) {
      float holes=fract(st.x*96.);
      if(abs(st.y-.5)>.421 && abs(st.y-.5)<.473 && holes>.16 && holes<.82) discard;
      float frame=fract(st.x*12.);
      vec3 scene=texture2D(panorama,vec2(frame,st.y)).rgb;
      vec3 film=vec3(.91,.064,.005)*(.51+.44*n.z);
      if(frame>.028 && frame<.972 && abs(st.y-.5)<.376)
        film*=.24+1.23*scene.r;
      c=film+c*vec3(.41,.17,.078);
    }
    float rim=pow(1.-max(0.,dot(n,eye)),5.);
    if(kind!=1)c=mix(c,vec3(.97,.94,.91),rim*.62);
    gl_FragColor=vec4(c,1.);
  }`;

function vinylLabel() {
  const board = document.createElement("canvas");
  board.width = board.height = 512;
  const ctx = board.getContext("2d");
  ctx.fillStyle = "#1128ee";
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = "#fffae6";
  ctx.textAlign = "center";
  ctx.font = "900 58px Arial";
  ctx.fillText("CYLINDER", 256, 144);
  ctx.fillText("FIVE", 256, 197);
  ctx.font = "bold 25px Arial";
  ctx.fillText("CHRIS ZABRISKIE", 256, 342);
  ctx.fillRect(72, 372, 368, 3);
  ctx.font = "18px monospace";
  ctx.fillText("UMBRAL    /    2014", 256, 408);
  const map = new T.CanvasTexture(board);
  map.anisotropy = 4;
  return map;
}

// Each profile is swept along a closed path. Vertices on both seams share
// normals so the reflection stays continuous across the weld.
function sweep(kind, small) {
  const segments = small ? 310 : 512,
    sides = kind === 3 ? 16 : small ? 64 : 92;
  const vertices = [],
    indices = [],
    texture = [];
  const tau = Math.PI * 2,
    sin = Math.sin,
    cos = Math.cos;
  function path(t) {
    const r = 1 + 0.36 * cos(t * 3 + 0.54);
    return new T.Vector3(
      r * sin(2 * t),
      r * cos(2 * t),
      0.52 * sin(3 * t + 0.54),
    );
  }
  const knot = new T.CatmullRomCurve3(
    Array.from({ length: 160 }, (_, i) => path((tau * i) / 160)),
    true,
  );
  const frame = knot.computeFrenetFrames(segments, true);
  for (let i = 0; i <= segments; i++) {
    const u = i / segments,
      a = tau * u;
    const c = knot.getPointAt(u);
    for (let j = 0; j <= sides; j++) {
      const v = j / sides,
        b = tau * v;
      let x, y, z;
      if (kind === 0) {
        const f = 0.42 + 0.075 * cos(3 * a + 0.1) + 0.05 * sin(6 * a + 1);
        const q = 0.045 * sin(3 * b + 7 * a) + 1;
        const p = c
          .clone()
          .addScaledVector(frame.normals[i], cos(b) * f * q)
          .addScaledVector(frame.binormals[i], sin(b) * f * q * 0.87);
        x = p.x;
        y = p.y;
        z = p.z;
      } else if (kind === 1) {
        const d = 0.04 + 0.96 * v;
        x = 1.5 * d * cos(a);
        y = 1.5 * d * sin(a);
        z = 0;
      } else if (kind === 2) {
        const twist = 2 * a + 0.42;
        const w = 0.64 * cos(b),
          h = 0.23 * sin(b);
        const r = 1.04 + w * cos(twist) - h * sin(twist) + 0.1 * cos(4 * a);
        x = r * cos(a);
        y = r * sin(a);
        z = 0.38 * sin(3 * a) + w * sin(twist) + h * cos(twist);
      } else {
        const k = 1.06 + (v - 0.5) * 0.9 * cos(a * 2 + 0.34);
        x = k * 1.3 * cos(a);
        y = k * sin(a);
        z = 0.68 * cos(a * 2 - 0.34) + (v - 0.5) * 0.9 * sin(a * 2 + 0.34);
      }
      vertices.push(x, y, z);
      texture.push(...(kind === 1 ? [v, u] : [u, v]));
      if (i === segments || j === sides) continue;
      const p = i * (sides + 1) + j,
        q = p + sides + 1;
      indices.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(texture, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  function join(i, j) {
    const a = new T.Vector3()
      .fromBufferAttribute(n, i)
      .add(new T.Vector3().fromBufferAttribute(n, j))
      .normalize();
    n.setXYZ(i, a.x, a.y, a.z);
    n.setXYZ(j, a.x, a.y, a.z);
  }
  for (let j = 0; j <= sides; j++) join(j, segments * (sides + 1) + j);
  if (kind === 0 || kind === 2)
    for (let i = 0; i <= segments; i++)
      join(i * (sides + 1), i * (sides + 1) + sides);
  g.center();
  return g;
}

export function makeObjects(small, refresh) {
  const cache = new Map();
  const loader = new T.TextureLoader();
  const delta = loader.load(art("earth-parana_delta_0-hero.webp"), refresh);
  const film = loader.load(art("intervalos.webp"), refresh);
  const label = vinylLabel();
  const time = { value: 0 };
  const drop = new T.SphereGeometry(1, 32, 24);
  function finish(kind) {
    return new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: T.DoubleSide,
      uniforms: {
        kind: { value: kind },
        time,
        label: { value: label },
        panorama: { value: kind === 3 ? film : delta },
      },
    });
  }
  const chrome = finish(4);
  function get(i) {
    if (cache.has(i)) return cache.get(i);
    const object = new T.Group();
    const form = new T.Mesh(sweep(i, small), finish(i));
    object.add(form);
    if (i === 0) {
      for (const [x, y, z, r] of [
        [-1.65, 0.87, 0.5, 0.142],
        [-1.46, 1.19, -0.17, 0.057],
        [1.49, -0.67, 0.39, 0.19],
        [1.75, -0.42, 0.31, 0.054],
        [-1.53, -0.85, 0, 0.065],
      ]) {
        const bead = new T.Mesh(drop, chrome);
        bead.position.set(x, y, z);
        bead.scale.set(r, r * 1.12, r);
        object.add(bead);
      }
    }
    cache.set(i, object);
    return object;
  }
  return {
    get,
    time,
    dispose() {
      for (const group of cache.values()) {
        group.children[0].geometry.dispose();
        group.children[0].material.dispose();
      }
      for (const resource of [chrome, drop, delta, film, label])
        resource.dispose();
    },
  };
}
