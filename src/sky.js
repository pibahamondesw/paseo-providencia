import relief from './relief.json' with {type:'json'}
import { elevation } from './terrain.js'
import * as T from 'three'
import { brightenAtmosphere } from './atmosphere.js'
import { clamp, lerp, randomSource } from './drive.js'

function mountains(radius, profile, seed, base, snowLine) {
  const random = randomSource(seed)
  const count = profile.length
  const positions = [],
    colors = []
  const rows = []
  const face = (p, q, r) => {
    const light = q
      .clone()
      .sub(p)
      .cross(r.clone().sub(p))
      .normalize()
      .dot(new T.Vector3(0.75, 0.5, -0.3))
    const color = new T.Color(p.altitude > snowLine + random() * 370 ? 0xfffaf5 : base)
    color.lerp(new T.Color(0xffe2c7), Math.max(0, light) * 0.47)
    color.lerp(new T.Color(0x616da1), Math.max(0, -light) * 0.48)
    for (const v of [p, q, r]) {
      const c = color.clone().lerp(new T.Color(0xffecd4), Math.max(0, 0.73 - (v.y / radius) * 4))
      positions.push(...v.toArray())
      colors.push(...c.toArray())
    }
  }
  for (let j = 0; j < 10; j++) {
    const row = profile.map(([altitude,range], i) => {
      const a = ((i + (j?random()*.6:0)) * 2 * Math.PI) / count
      const r = radius * (1 - j * 0.037 + random() * 0.05 + 0.05 * Math.sin(i * 0.74))
      const h=lerp((altitude-617)/range*1.26,-.043,j/9)
      const vertex=new T.Vector3(r*Math.sin(a),r*h,-r*Math.cos(a))
      vertex.altitude=lerp(altitude,500,j/9)
      return vertex
    })
    rows.push(row)
    if (!j) continue
    for (let i = 0; i < count; i++) {
      const k = (i + 1) % count,
        prev = rows[j - 1]
      face(prev[i], row[i], row[k])
      face(prev[i], row[k], prev[k])
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false }))
}

const moods = [
  {
    at: -0.25,
    fog: 0x10162f,
    sun: 0xa6b2d8,
    power: 0.5,
    sky: 0x7888b4,
    ground: 0x5a5254,
    fill: 1.1,
    ridge: 0x1c2750,
  },
  {
    at: -0.08,
    fog: 0x3d3b52,
    sun: 0x9a90d8,
    power: 0.42,
    sky: 0x9094b4,
    ground: 0x665c5c,
    fill: 1.15,
    ridge: 0x45406e,
  },
  {
    at: 0.03,
    fog: 0xd8a88c,
    sun: 0xff9a5c,
    power: 1.9,
    sky: 0xcbbcc2,
    ground: 0xb58d84,
    fill: 1.5,
    ridge: 0xc98f92,
  },
  {
    at: 0.2,
    fog: 0xecd6bd,
    sun: 0xffc98a,
    power: 3.6,
    sky: 0xdfe3ea,
    ground: 0xb8a08c,
    fill: 1.85,
    ridge: 0xffe2cf,
  },
  {
    at: 0.5,
    fog: 0xbccddc,
    sun: 0xfff1dc,
    power: 4,
    sky: 0xdce6f0,
    ground: 0xb3a694,
    fill: 2.05,
    ridge: 0xffffff,
  },
]
const tones = ['fog', 'sun', 'sky', 'ground', 'ridge']
for (const mood of moods) for (const tone of tones) mood[tone] = new T.Color(mood[tone])
const overcast = {
  fog: new T.Color(0xaeb7c1),
  sky: new T.Color(0xd9e2ea),
  ground: new T.Color(0x9c9da6),
  ridge: new T.Color(0x97a1ad),
}

function readMood(height, out) {
  let i = 1
  while (i < moods.length - 1 && height > moods[i].at) i++
  const a = moods[i - 1],
    b = moods[i]
  const t = clamp((height - a.at) / (b.at - a.at), 0, 1)
  for (const tone of tones) out[tone].lerpColors(a[tone], b[tone], t)
  out.power = lerp(a.power, b.power, t)
  out.fill = lerp(a.fill, b.fill, t)
}

const skyShader = {
  vertexShader: `varying vec3 dir;
    void main(){
      dir=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader: `varying vec3 dir;
    uniform vec3 sun;
    uniform vec3 haze;
    uniform float clouds;
    uniform float rain;
    uniform float wind;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    float fbm(vec2 p){
      float v=0.,a=.5;
      for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(17.,9.);a*=.5;}
      return v;
    }
    void main(){
      vec3 ray=normalize(dir);
      float day=smoothstep(-.12,.2,sun.y);
      float dusk=exp(-pow((sun.y-.03)/.13,2.));
      float height=max(ray.y,0.);
      float toward=max(0.,dot(normalize(ray.xz+.0001),normalize(sun.xz+.0001)));
      vec3 noon=mix(mix(vec3(.72,.86,.97),vec3(.2,.55,.95),smoothstep(0.,.3,height)),vec3(.043,.27,.75),smoothstep(.18,.85,height));
      vec3 dark=mix(vec3(.035,.05,.14),vec3(.004,.008,.035),smoothstep(0.,.5,height));
      vec3 color=mix(dark,noon,day);
      vec3 glow=mix(vec3(.75,.28,.3),vec3(1.,.55,.2),toward);
      color=mix(color,glow,dusk*(1.-smoothstep(0.,.42,height))*(.35+.6*toward));
      color=mix(haze,color,smoothstep(-.02,.16,ray.y));
      float disc=max(0.,dot(ray,sun));
      float clear=1.-clouds*.9;
      color+=vec3(1.,.8,.5)*(.3*pow(disc,14.)+2.2*pow(disc,900.))*smoothstep(-.1,.05,sun.y)*clear;
      vec3 lunar=normalize(vec3(-sun.x,max(.3,-sun.y),-sun.z-.2));
      float moon=distance(ray,lunar);
      float night=1.-smoothstep(-.16,.04,sun.y);
      vec2 uv=ray.xz*600./(ray.y+1.1);
      float star=step(.996,hash(floor(uv)))*(1.-smoothstep(.02,.28,length(fract(uv)-.5)))*step(.02,ray.y);
      color+=night*clear*(star*.7+vec3(.5,.7,1.)*(.3*exp(-moon*22.)+1.2*(1.-smoothstep(.022,.0235,moon))));
      if(ray.y>.015){
        vec2 p=ray.xz/(ray.y+.16)*1.35+wind*vec2(.012,.005);
        float shape=fbm(p);
        float cover=smoothstep(.72-clouds*.62,.92-clouds*.5,shape+.12*fbm(p*3.1));
        float shade=fbm(p+sun.xz*.18);
        vec3 lit=mix(vec3(1.),vec3(1.,.72,.55),dusk*.8)*mix(.1,1.,day);
        vec3 body=mix(lit*.62,lit,smoothstep(.75,.25,shade));
        body=mix(body,vec3(.46,.5,.56)*mix(.1,1.,day),clouds*clouds*.62+rain*.25);
        color=mix(color,body,cover*smoothstep(.015,.13,ray.y)*.94);
      }
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
}

const shadowReach = 54,
  shadowLead = 20

const shadowTexel = (2 * shadowReach) / 2048,
  sunStep = Math.PI / 720
export function steadyShadow() {
  const across = new T.Vector3(),
    upward = new T.Vector3(),
    centre = new T.Vector3()
  const snap = (value, step) => Math.round(value / step) * step
  return (sun, bearing, x, y, z) => {
    const height = snap(Math.asin(bearing.y / bearing.length()), sunStep),
      heading = snap(Math.atan2(bearing.x, bearing.z), sunStep)
    bearing.set(Math.sin(heading) * Math.cos(height), Math.sin(height), Math.cos(heading) * Math.cos(height))
    across.set(0, 1, 0).cross(bearing).normalize()
    upward.crossVectors(bearing, across)
    centre.set(x, y, z)
    const [u, v, w] = [across, upward, bearing].map((axis) => snap(centre.dot(axis), shadowTexel))
    centre.set(0, 0, 0).addScaledVector(across, u).addScaledVector(upward, v).addScaledVector(bearing, w)
    sun.target.position.copy(centre)
    sun.position.copy(centre).addScaledVector(bearing, 130)
  }
}

export function landscape(scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(3300, 48, 32),
    new T.ShaderMaterial({
      uniforms: {
        sun: { value: new T.Vector3(0, 1, 0) },
        haze: { value: new T.Color() },
        clouds: { value: 0 },
        rain: { value: 0 },
        wind: { value: 0 },
      },
      side: T.BackSide,
      depthWrite: false,
      ...skyShader,
    }),
  )
  sky.renderOrder = -1
  let season
  function setSeason(value){
    if(season===value)return
    season=value
    for(const mesh of sky.children){mesh.geometry.dispose();mesh.material.dispose()}
    sky.clear()
    const snowLine=[0,4350,3350,2140,2960][value]
    sky.add(mountains(2600,relief[1],33,0x8892af,snowLine),mountains(1530,relief[0],15,0x6e7a92,snowLine))
  }
  scene.add(sky)
  scene.fog = new T.FogExp2(0xffead3, 0.0068)
  const sun = new T.DirectionalLight(0xffebc9, 2.35)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -shadowReach, right: shadowReach, top: shadowReach, bottom: -shadowReach, near: 1, far: 260 })
  sun.shadow.normalBias = 0.13
  sun.shadow.bias = -0.00025
  sun.shadow.radius = 2
  const ambient = new T.HemisphereLight(0xfffaff, 0xdad5e6, 1.85)
  const beams = new T.SpotLight(0xffedca, 0, 52, 0.48, 0.74, 1.23)
  scene.add(sun, sun.target, ambient, beams, beams.target)
  const mood = {
    fog: new T.Color(),
    sun: new T.Color(),
    sky: new T.Color(),
    ground: new T.Color(),
    ridge: new T.Color(),
    power: 1,
    fill: 1,
  }
  const bearing = new T.Vector3()
  const settle = steadyShadow()
  const { uniforms } = sky.material
  return ({ x, z, dx, dz }, weather) => {
    setSeason(weather.currentSeason??1)
    const { sun: at, clouds, rain, dark, daylight,smog=0 } = weather
    readMood(at.y, mood)
    const grey = clouds * 0.75 * (0.25 + 0.75 * daylight)
    for (const tone of Object.keys(overcast)) mood[tone].lerp(overcast[tone], grey * daylight)
    uniforms.sun.value.set(at.x, at.y, at.z)
    uniforms.haze.value.copy(mood.fog)
    uniforms.clouds.value = clouds
    uniforms.rain.value = rain
    uniforms.wind.value = weather.wind
    scene.fog.color.copy(mood.fog)
    scene.fog.density = 0.005+smog*.0025 + dark * 0.0022 + rain * 0.0042
    sun.color.copy(mood.sun)
    sun.intensity = mood.power * (1 - clouds * 0.72)
    brightenAtmosphere(weather, mood.fog, mood.sun)
    ambient.color.copy(mood.sky)
    ambient.groundColor.copy(mood.ground)
    ambient.intensity = mood.fill * (1 + clouds * 0.12 * daylight)
    for (const ridge of sky.children){
      ridge.material.color.copy(mood.ridge)
      ridge.material.transparent=true
      ridge.material.opacity=Math.max(.045,1-smog-rain*.89)
      ridge.material.depthWrite=false
      ridge.renderOrder=ridge===sky.children[0]?-3:-2
    }
    beams.intensity = dark * 170
    const y = elevation(x, z)
    beams.position.set(x + dx * 1.96, y + 0.87, z + dz * 1.96)
    beams.target.position.set(x + dx * 17, y, z + dz * 17)
    sky.position.set(x, y, z)
    if (at.y > -0.02) bearing.set(at.x, Math.max(0.24, at.y), at.z)
    else bearing.set(-at.x, Math.max(0.45, -at.y), -at.z - 0.2)
    settle(sun, bearing, x + dx * shadowLead, y, z + dz * shadowLead)
  }
}
