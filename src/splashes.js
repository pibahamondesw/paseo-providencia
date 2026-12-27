import * as T from 'three'
import { elevation } from './terrain.js'

const crowns = 340,
  beadsPerCrown = 5
const life = 0.3

export function splashes(scene) {
  const count = crowns * beadsPerCrown
  const geometry = new T.BufferGeometry()
  const spots = new Float32Array(count * 3),
    throws = new Float32Array(count * 3),
    births = new Float32Array(count).fill(-9)
  for (let i = 0; i < count; i++) {
    const angle = ((i % beadsPerCrown) / beadsPerCrown) * Math.PI * 2 + i
    const reach = 0.16 + Math.random() * 0.22
    throws.set([Math.cos(angle) * reach, 0.6 + Math.random() * 0.6, Math.sin(angle) * reach], i * 3)
  }
  const spotAttribute = new T.BufferAttribute(spots, 3).setUsage(T.DynamicDrawUsage),
    birthAttribute = new T.BufferAttribute(births, 1).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', spotAttribute)
  geometry.setAttribute('throwing', new T.BufferAttribute(throws, 3))
  geometry.setAttribute('birth', birthAttribute)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 }, tint: { value: new T.Color() }, zoom: { value: 900 } },
    vertexShader: `attribute vec3 throwing;attribute float birth;uniform float clock;uniform float zoom;varying float fade;
      void main(){
        float age=clock-birth;
        float alive=step(0.,age)*step(age,${life});
        vec3 p=position+throwing*age;
        p.y+=-4.6*age*age;
        vec4 seen=viewMatrix*vec4(p,1.);
        fade=alive*(1.-age/${life})*(1.-smoothstep(10.,17.,-seen.z));
        gl_Position=fade>0.?projectionMatrix*seen:vec4(2.,2.,2.,1.);
        gl_PointSize=clamp(zoom*.0075/-seen.z,1.,5.);
      }`,
    fragmentShader: `uniform vec3 tint;varying float fade;
      void main(){if(length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(tint,fade*.75);}`,
  })
  const spray = new T.Points(geometry, material)
  spray.frustumCulled = false
  scene.add(spray)
  let next = 0,
    owed = 0
  function strike(x, y, z, clock) {
    for (let k = 0; k < beadsPerCrown; k++) {
      const i = next * beadsPerCrown + k
      spots.set([x, y, z], i * 3)
      births[i] = clock
    }
    next = (next + 1) % crowns
  }
  return (camera, weather, dt) => {
    spray.visible = weather.rain > 0.05
    if (!spray.visible) return
    const { clock, tint, zoom } = material.uniforms
    clock.value += dt
    if (clock.value > 1000) {
      clock.value = 0
      births.fill(-9)
    }
    tint.value.setScalar(0.32 + 0.55 * weather.daylight)
    zoom.value = innerHeight
    owed += weather.rain * dt * (crowns / life) * 0.95
    const { x, z } = camera.position
    const ahead = -Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10])
    while (owed >= 1) {
      owed--
      const angle = ahead + (Math.random() - 0.5) * 1.6,
        far = 2.5 + Math.random() * 13
      const u = x + Math.sin(angle) * far,
        v = z - Math.cos(angle) * far
      strike(u, elevation(u, v) + 0.03, v, clock.value)
    }
    spotAttribute.needsUpdate = birthAttribute.needsUpdate = true
  }
}
