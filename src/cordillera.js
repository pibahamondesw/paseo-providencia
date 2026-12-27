import * as T from 'three'
import { atmosphere } from './atmosphere.js'

const bearings = 720
const cityAltitude = 617
const curvature = 2 * 6371000 * 1.15
const fields = 4
const backdrop = 3500

export function readRelief(buffer) {
  const data = new Int16Array(buffer)
  const rings = data.length / fields / bearings
  return {
    rings,
    at(ring, bearing) {
      const i = (ring * bearings + (bearing % bearings)) * fields
      return { altitude: data[i], reach: data[i + 1] * 4, east: data[i + 2] / 8000, south: data[i + 3] / 8000 }
    },
  }
}

export function reliefGeometry(relief) {
  const position = [],
    gradient = [],
    index = []
  for (let ring = 0; ring < relief.rings; ring++)
    for (let i = 0; i < bearings; i++) {
      const { altitude, reach, east, south } = relief.at(ring, i)
      const angle = (i / bearings) * Math.PI * 2
      position.push(Math.sin(angle) * reach, altitude - cityAltitude - reach ** 2 / curvature, -Math.cos(angle) * reach)
      gradient.push(east, south, altitude)
    }
  for (let ring = relief.rings - 1; ring > 0; ring--)
    for (let i = 0; i < bearings; i++) {
      const next = (i + 1) % bearings
      const [a, b, c, d] = [[ring, i], [ring, next], [ring - 1, next], [ring - 1, i]].map(([r, k]) => r * bearings + k)
      index.push(a, b, c, a, c, d)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('gradient', new T.Float32BufferAttribute(gradient, 3))
  geometry.setIndex(index)
  return geometry
}

const shaders = {
  vertexShader: `
    attribute vec3 gradient;
    varying vec3 ground;
    varying vec3 land;
    varying float reach;
    void main(){
      vec3 away=position-cameraPosition;
      reach=length(away);
      ground=position;
      land=gradient;
      gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+away*(${backdrop}./reach),1.);
    }`,
  fragmentShader: `
    varying vec3 ground;
    varying vec3 land;
    varying float reach;
    uniform vec3 sunward;
    uniform vec3 sunlight;
    uniform vec3 horizon;
    uniform vec3 zenith;
    uniform vec3 haze;
    uniform float snowLine;
    uniform float murk;
    uniform float green;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    float ridged(vec2 p){
      float v=0.,a=.5;
      for(int i=0;i<4;i++){v+=a*(1.-abs(2.*noise(p)-1.));p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}
      return v;
    }
    void main(){
      float altitude=land.z;
      float relief=smoothstep(.03,.2,length(land.xy));
      float scale=max(120.,reach*.028);
      vec2 at=ground.xz/scale;
      float step=.12;
      float here=ridged(at);
      vec2 gully=vec2(ridged(at+vec2(step,0.))-here,ridged(at+vec2(0.,step))-here)/step*.2*relief;
      vec3 normal=normalize(vec3(-land.x-gully.x,1.,-land.y-gully.y));
      float steep=1.-normal.y;
      float southern=smoothstep(-.2,.45,normal.z);
      vec3 scrub=mix(mix(vec3(.33,.27,.17),vec3(.2,.25,.12),green),vec3(.12,.16,.09),clamp(southern*.7+here*.45-.2+.5*(1.-smoothstep(3000.,7000.,length(ground.xz))),0.,1.));
      vec3 rock=mix(vec3(.3,.235,.19),vec3(.25,.225,.22),smoothstep(2000.,3400.,altitude))*(.72+.5*here);
      vec3 tone=mix(scrub,rock,smoothstep(1500.,2500.,altitude+500.*(here-.5)));
      vec3 town=vec3(.36,.35,.33)*(.75+.5*noise(ground.xz/90.));
      tone=mix(town,tone,max(relief,smoothstep(820.,980.,altitude)));
      float cold=altitude+620.*(here-.55)+380.*(southern-.4)-900.*max(0.,steep-.28);
      tone=mix(tone,vec3(.9,.93,.97),smoothstep(snowLine-160.,snowLine+240.,cold));
      float facing=max(0.,dot(normal,sunward));
      vec3 light=sunlight*facing*.95+mix(horizon,zenith,.55)*(.2+.16*normal.y);
      vec3 color=tone*light;
      float veil=1.-exp(-reach*murk);
      veil=max(veil,.42*exp(-max(0.,altitude-700.)/260.)*(1.-exp(-reach/2600.)));
      gl_FragColor=vec4(color,smoothstep(500.,1100.,reach));
      #include <tonemapping_fragment>
      gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,clamp(veil,0.,1.));
      #include <colorspace_fragment>
    }`,
}

const snowLines = { 1: 4300, 2: 3300, 3: 2150, 4: 2950 }
const verdure = { 1: 0.15, 2: 0.2, 3: 0.8, 4: 0.9 }

export function cordillera(buffer) {
  const { sunward, sunlight, horizon, zenith } = atmosphere
  const uniforms = {
    sunward,
    sunlight,
    horizon,
    zenith,
    haze: { value: new T.Color() },
    snowLine: { value: 4300 },
    green: { value: 0 },
    murk: { value: 1 / 60000 },
  }
  const material = new T.ShaderMaterial({ ...shaders, uniforms, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })
  material.forceSinglePass = true
  const mesh = new T.Mesh(reliefGeometry(readRelief(buffer)), material)
  mesh.frustumCulled = false
  mesh.matrixAutoUpdate = false
  mesh.renderOrder = -2
  return {
    mesh,
    update(fog, { currentSeason = 1, smog = 0, rain = 0, clouds = 0 }) {
      uniforms.haze.value.copy(fog)
      uniforms.snowLine.value = snowLines[currentSeason]
      uniforms.green.value = verdure[currentSeason]
      uniforms.murk.value = 1 / 130000 + smog / 14000 + rain / 3500 + clouds / 90000
    },
  }
}
