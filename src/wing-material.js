import * as T from "three";
import { enamel } from "./enamel.js";

export function wings(upper, small, uniforms) {
  const map = enamel(upper, small ? 768 : 1536);
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, ink: { value: map }, upper: { value: upper } },
    side: T.DoubleSide,
    transparent: true,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal, vView;
      void main(){
        vUv=uv;
        vNormal=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vView=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform sampler2D ink;
      uniform sampler2D printMap;
      uniform bool upper;
      uniform float series;
      uniform vec3 darkInk,lightInk,trim;
      uniform vec2 lightPos;
      varying vec2 vUv;
      varying vec3 vNormal,vView;

      float hash(vec2 p){
        vec3 p3 = fract(vec3(p.xyx)*vec3(.1031, .1030, .0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }

      void main() {
        vec4 cell=texture2D(ink,vUv);
        if(cell.a < .04) discard;
        vec2 p = vec2(vUv.x, vUv.y*.75 - (upper ? .125 : .6667));
        vec2 st=vec2(length(p),atan(p.y,p.x));
        float patchNoise = hash(floor(p*vec2(660.,905.)));
        float thread = hash(floor(st.yx*vec2(1150.,4.)));
        vec3 eye=normalize(vView);
        vec3 n=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
        if(n.z<0.) n=-n;
        float grain=(patchNoise*.45+thread*.55-.5);
        vec3 l=normalize(vec3(-.3+lightPos.x,.4+lightPos.y, .82));
        float along=sin(st.x*19.+3.*st.y+grain*.4);
        float facing=dot(n,l);
        float gleam=dot(reflect(-eye,n),l);
        float pearl=clamp(.4*along+.5*facing+.3+grain*.36,0.,1.);
        vec3 printColor=texture2D(printMap,vec2(.98-p.x, .52+p.y*.77)).rgb;
        float river=dot(printColor,vec3(.31,.47,.22));
        float streaks=sin(st.x*83.+thread*4.+3.*st.y)*.07;
        float pigment=clamp(.12+grain*.2+pearl*.43+streaks,0.,1.);
        vec3 lake;
        if(series<.5) {
          // Preserve fine river channels and floodplain features inside the cells.
          pigment = clamp(pigment*.5+river*.83,0.,1.);
          lake=mix(darkInk,lightInk,smoothstep(.21,.97,pigment));
          lake+=vec3(.07,.07,.13)*sin(3.*st.y+st.x*9.+facing*2.);
          lake=mix(lake,printColor*vec3(1.,1.12,1.3),.32);
          lake=mix(lake,trim,smoothstep(.12,.58,printColor.r-printColor.g)*.82);
        } else if(series<1.5){
          float grooves=sin(st.x*614.)*.085;
          float wave=sin(st.y*29.+.5*sin(st.x*31.))*sin(st.x*15.);
          lake=mix(darkInk,lightInk,pigment+grooves+.16*wave);
          lake+=trim*.3*smoothstep(.92,1.,sin(st.y*197.))*abs(wave);
        } else if(series<2.5){
          float folds=.5+.5*sin(22.*st.y+sin(st.x*5.));
          lake=mix(darkInk,lightInk,pigment*.46+.6*folds);
          lake+=vec3(.39,.24,.14)*pow(folds,7.);
        } else {
          float strip=abs(fract(st.x*21.)-.5);
          lake=mix(darkInk,lightInk,pigment+.26*sin(st.y*14.+st.x*13.));
          lake+=vec3(.65,.42,.2)*smoothstep(.42,.48,strip)*smoothstep(.74,.82,cos(23.*st.y));
        }
        vec3 undercoat=vec3(.01,.012,.025)+darkInk*.12+grain*.042;
        float glint=pow(max(0.,1.-abs(dot(n,vec3(.24,.8,.11))+.09)),12.);
        undercoat+=lightInk*(.065+.12*glint)*(.65+grain)*sin(34.*st.y+st.x*3.5);
        lake*=.91+.17*sin(st.y*26.+st.x*7.)+thread*.13;
        lake+=lightInk*glint*.36;

        vec3 col=mix(undercoat,lake,smoothstep(.1,.9,cell.r)*1.11);
        col *= .75+.36*facing+.21*thread;
        col+=lightInk*.09*pow(max(0.,gleam),5.);
        col+=vec3(.65,.72,.81)*pow(max(0.,gleam),42.)*(.12+cell.r*.25);
        // A raised edge catches the studio lights even on a still wing.
        vec2 bump = vec2(dFdx(cell.g),dFdy(cell.g));
        vec3 bevel = normalize(n-vec3(bump*1.6,0.));
        vec3 r=reflect(-eye,bevel);
        float high=pow(max(0.,dot(r,l)),12.);
        float softbox=smoothstep(.48,.93,abs(sin(r.y*7.+r.x*3.1+st.x*4.)));
        vec3 gilt=mix(vec3(.34,.14,.041),vec3(1.,.74,.36),.3+softbox*.69);
        gilt+=vec3(.57,.66,.67)*(high+smoothstep(.92,1.,softbox)*.46);
        col=mix(col,gilt,smoothstep(.08,.68,cell.g));
        vec3 jewel=mix(trim,vec3(1.,.89,.68),smoothstep(.73,1.,cos(st.x*42.5))*.54+cell.g*.51);
        col=mix(col,jewel*(.78+.35*pearl)+pow(max(0.,gleam),10.)*.24,cell.b);
        col*=smoothstep(.005,.145,st.x)*.74+.26;
        col+=vec3(1.,.9,.69)*cell.g*pow(clamp(dot(reflect(-eye,bevel),l),0.,1.),52.);
        col+=vec3(.67,.92,1.)*pow(max(0.,dot(n,normalize(vec3(.22,-.09,1.)))),90.)*.19;
        if(!upper) col*=.55+.45*smoothstep(.005,.16,-p.y);
        gl_FragColor=vec4(col,cell.a);
      }`,
  });
  const geo = new T.PlaneGeometry(384, 288, 48, 36);
  const pos = geo.attributes.position;
  function shape(series) {
    for (let i = 0; i < pos.count; i++) {
      const u = geo.attributes.uv.getX(i) * 384;
      const v = geo.attributes.uv.getY(i) * 288 - (upper ? 48 : 256);
      const r = Math.hypot(u, v);
      let x = u,
        y = v,
        z =
          Math.sin(r * 0.012) * 14 +
          Math.cos(v * 0.028 + u * 0.007) * r * 0.026;
      if (series === 1) {
        x *= upper ? 1.09 - 0.33 * (v / 240) ** 2 : 1.32;
        y *= upper ? 0.94 : 1.47;
        if (!upper && v < -143) y = -210 + (v + 143) * 0.18;
      } else if (series === 2) {
        x *= upper ? 0.87 : 1.05;
        y += upper ? -u * 0.12 : Math.sin(u * 0.029) * u * 0.18;
        z += Math.sin(Math.atan2(v, u) * 22 + r * 0.005) * r * 0.05;
      } else if (series === 3) {
        y *= upper ? 0.68 : 1.16;
        x *= upper ? 0.99 : 1.29;
        y -= upper ? 0 : Math.sin(u * 0.018) * u * 0.16;
        if (!upper && v < -156) y = -181 + (v + 156) * 0.36;
      }
      pos.setXYZ(i, x, y, z + (upper ? 12 : -18));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  return { geo, material, shape };
}
