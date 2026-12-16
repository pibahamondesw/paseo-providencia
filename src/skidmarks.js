import * as T from 'three'
import { elevation, slope } from './terrain.js'
import { point } from './rules.js'

const capacity = 700

export function skidmarks(scene) {
  const geometry = new T.PlaneGeometry(0.17, 1).rotateX(-Math.PI / 2)
  const material = new T.MeshBasicMaterial({
    color: 0x17161c,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  })
  const mesh = new T.InstancedMesh(geometry, material, capacity)
  mesh.frustumCulled = false
  mesh.count = 0
  scene.add(mesh)
  const stamp = new T.Object3D()
  let next = 0,
    last
  return (car) => {
    if (!car.skid || car.onSidewalk) {
      last = null
      return
    }
    const wheels = [-0.66, 0.66].map((side) => point(car, -1.2, side))
    if (last) {
      const length = Math.hypot(wheels[0].x - last[0].x, wheels[0].z - last[0].z)
      if (length < 0.25) return
      if (length < 3)
        wheels.forEach((wheel, i) => {
          const yaw = Math.atan2(wheel.x - last[i].x, last[i].z - wheel.z)
          const middle = { x: (wheel.x + last[i].x) / 2, z: (wheel.z + last[i].z) / 2 }
          stamp.position.set(middle.x, elevation(middle.x, middle.z) + 0.034, middle.z)
          stamp.rotation.set(slope(middle, yaw), -yaw, 0, 'YXZ')
          stamp.scale.set(1, 1, length + 0.05)
          stamp.updateMatrix()
          mesh.setMatrixAt(next, stamp.matrix)
          next = (next + 1) % capacity
          mesh.count = Math.max(mesh.count, next)
        })
      mesh.instanceMatrix.needsUpdate = true
    }
    last = wheels
  }
}
