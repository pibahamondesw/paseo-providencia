import * as T from 'three'

import { ceiling } from './stations.js'
import { elevation } from './terrain.js'

export const shelter = {
  roofAxis: { value: new T.Vector4() },
  roofSize: { value: new T.Vector3() },
}

export const roofMask = `
  uniform vec4 roofAxis;
  uniform vec3 roofSize;
  bool sheltered(vec3 p){
    vec2 offset=p.xz-roofAxis.xy;
    vec2 local=vec2(dot(offset,roofAxis.zw),dot(offset,vec2(-roofAxis.w,roofAxis.z)));
    return p.y<roofSize.z && all(lessThan(abs(local),roofSize.xy));
  }`

export function setShelter(station) {
  if (!station) return shelter.roofSize.value.set(0, 0, 0)
  const { x, z, dx, dz, length, depth } = station.canopy
  shelter.roofAxis.value.set(x, z, dx, dz)
  shelter.roofSize.value.set(length / 2, depth / 2, elevation(x, z) + ceiling)
}

const drops = 2600
const reach = 26

export function rainfall(scene) {
  const geometry = new T.BufferGeometry()
  const positions = new Float32Array(drops * 6),
    ends = new Float32Array(drops * 2)
  for (let i = 0; i < drops; i++) {
    const spot = [Math.random() * reach, Math.random() * reach, Math.random() * reach]
    positions.set(spot, i * 6)
    positions.set(spot, i * 6 + 3)
    ends[i * 2 + 1] = 1
  }
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  geometry.setAttribute('end', new T.BufferAttribute(ends, 1))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...shelter,
      eye: { value: new T.Vector3() },
      fall: { value: 0 },
      strength: { value: 0 },
      tint: { value: new T.Color() },
    },
    vertexShader: `${roofMask}
      attribute float end;
      uniform vec3 eye;
      uniform float fall;
      varying float fade;
      void main(){
        vec3 p=position+vec3(fall*.09,-fall,fall*.04);
        p=mod(p-eye,${reach}.)-${reach / 2}.+eye;
        p+=end*vec3(-.035,.46,-.015);
        float d=distance(p,eye);
        fade=(1.-end*.8)*(1.-smoothstep(5.,${reach / 2}.,d))*smoothstep(1.2,1.7,d);
        if(sheltered(p)) fade=0.;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `uniform float strength;
      uniform vec3 tint;
      varying float fade;
      void main(){gl_FragColor=vec4(tint,fade*strength*.55);}`,
  })
  const rain = new T.LineSegments(geometry, material)
  rain.frustumCulled = false
  scene.add(rain)
  return (camera, weather, dt) => {
    rain.visible = weather.rain > 0.03
    if (!rain.visible) return
    const { uniforms } = material
    uniforms.eye.value.copy(camera.position)
    uniforms.fall.value = (uniforms.fall.value + dt * 15) % (reach * 100)
    uniforms.strength.value = weather.rain
    uniforms.tint.value.setScalar(0.5 + 0.4 * weather.daylight)
    geometry.setDrawRange(0, Math.floor(drops * Math.min(1, weather.rain + 0.15)) * 2)
  }
}
