import { slope } from './terrain.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function mirrors(scene, vehicle) {
  const rear = new T.PerspectiveCamera(43, 3.2, 0.12, 3800)
  const target = new T.WebGLRenderTarget(1024, 320)
  const frame = new T.MeshStandardMaterial({ color: 0x24232a, roughness: 0.42 })
  const rim = new T.MeshBasicMaterial({ color: 0xb5b5b0 })
  function mirror(group, side) {
    const w = side ? 0.19 : 0.27,
      h = side ? 0.135 : 0.075
    const shell = (width, height, depth, r, mat, x, y, z) => {
      const m = new T.Mesh(new RoundedBoxGeometry(width, height, depth, 3, r), mat)
      m.position.set(x, y, z)
      group.add(m)
    }
    shell(w + 0.024, h + 0.024, 0.037, 0.019, frame, 0, 0, -0.021)
    shell(w + 0.007, h + 0.007, 0.012, 0.006, rim, 0, 0, -0.006)
    const shape = new T.Shape()
    const r = side ? 0.034 : 0.011
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      shape.absarc(
        (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r),
        (i < 2 ? 1 : -1) * (h / 2 - r),
        r,
        a,
        a + Math.PI / 2,
      )
    }
    const geo = new T.ShapeGeometry(shape)
    const { uv, position } = geo.attributes
    const span = side ? 0.32 : 0.445
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(
        i,
        0.5 - side * 0.282 - (position.getX(i) / w) * span,
        0.5 + (position.getY(i) / w) * span * 3.2,
      )
    }
    geo.translate(0, 0, 0.002)
    group.add(
      new T.Mesh(geo, new T.MeshBasicMaterial({ map: target.texture, toneMapped: false, fog: false })),
    )
  }
  mirror(vehicle.mirrors.center, 0)
  mirror(vehicle.mirrors.left, -1)
  mirror(vehicle.mirrors.right, 1)
  let last = -Infinity
  return (renderer, car, active, now) => {
    if (!active) {
      last = -Infinity
      return
    }
    if (now - last < 1000 / 24) return
    last = now
    rear.position.set(
      car.x - Math.sin(car.yaw) * (car.body?.length ?? 1.82),
      1.39 + (car.rig?.seat ?? 0) + vehicle.group.position.y - 1.82 * slope(car, car.yaw),
      car.z + Math.cos(car.yaw) * (car.body?.length ?? 1.82),
    )
    rear.rotation.set(-0.065 - slope(car, car.yaw), Math.PI - car.yaw, 0, 'YXZ')
    vehicle.group.visible = false
    const shadows = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(target)
    renderer.render(scene, rear)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = shadows
    vehicle.group.visible = true
  }
}
