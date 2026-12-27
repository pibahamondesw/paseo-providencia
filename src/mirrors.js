import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const layout = {
  center: { size: [0.33, 0.088], radius: 0.018, eye: [0, 1.34, 0.8], fov: 31, down: 0.16, out: 0, pixels: [640, 170] },
  left: { size: [0.235, 0.165], radius: 0.036, eye: [-1, 1.14, -0.66], fov: 38, down: 0.19, out: -0.13, pixels: [340, 240] },
  right: { size: [0.235, 0.165], radius: 0.036, eye: [1, 1.14, -0.66], fov: 38, down: 0.19, out: 0.13, pixels: [340, 240] },
}

function roundedPane([w, h], r) {
  const shape = new T.Shape()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    shape.absarc((i === 0 || i === 3 ? 1 : -1) * (w / 2 - r), (i < 2 ? 1 : -1) * (h / 2 - r), r, a, a + Math.PI / 2)
  }
  const pane = new T.ShapeGeometry(shape, 8)
  const { uv, position } = pane.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - position.getX(i) / w, 0.5 + position.getY(i) / h)
  return pane.translate(0, 0, 0.002)
}

export function mirrors(scene, vehicle) {
  const shellFinish = new T.MeshStandardMaterial({ color: 0x1d1e22, roughness: 0.5 })
  const rimFinish = new T.MeshStandardMaterial({ color: 0xc9cbcc, roughness: 0.25, metalness: 0.6 })
  const views = Object.entries(layout).map(([name, { size, radius, eye, fov, down, out, pixels }]) => {
    const [w, h] = size
    const target = new T.WebGLRenderTarget(...pixels, { samples: 4, type: T.HalfFloatType })
    const holder = vehicle.mirrors[name]
    const housing = (width, height, depth, r, material, z) => {
      const part = new T.Mesh(new RoundedBoxGeometry(width, height, depth, 4, r), material)
      part.position.z = z
      holder.add(part)
    }
    housing(w + 0.02, h + 0.02, 0.036, 0.017, name === 'center' ? shellFinish : rimFinish, -0.021)
    housing(w + 0.006, h + 0.006, 0.012, 0.006, shellFinish, -0.006)
    holder.add(
      new T.Mesh(
        roundedPane(size, radius),
        new T.MeshBasicMaterial({ map: target.texture, color: 0xe9eef2, fog: false }),
      ),
    )
    const camera = new T.PerspectiveCamera(fov, w / h, 0.06, 3800)
    const aim = new T.Quaternion().setFromEuler(new T.Euler(-down, Math.PI + out, 0, 'YXZ'))
    return { name, target, camera, aim, holder, reach: w, eye: new T.Vector3(...eye) }
  })
  let turn = 0
  function capture(renderer, { target, camera, aim, eye }, car) {
    const { group, shell, cabin } = vehicle
    const ownBody = !car.service
    camera.position.copy(eye)
    camera.position.y += car.rig?.seat ?? 0
    group.updateMatrixWorld()
    group.localToWorld(camera.position)
    camera.quaternion.copy(group.quaternion).multiply(aim)
    const shown = { shell: shell.visible, cabin: cabin.visible, group: group.visible }
    group.visible = ownBody
    shell.visible = ownBody
    cabin.visible = false
    const shadows = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = shadows
    shell.visible = shown.shell
    cabin.visible = shown.cabin
    group.visible = shown.group
  }
  const frustum = new T.Frustum(),
    lens = new T.Matrix4(),
    outline = new T.Sphere()
  function inSight(eye) {
    eye.updateMatrixWorld()
    frustum.setFromProjectionMatrix(lens.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse))
    return views.filter(({ holder, reach }) => {
      holder.getWorldPosition(outline.center)
      outline.radius = reach / 2
      return frustum.intersectsSphere(outline)
    })
  }
  return (renderer, car, active, eye, sketched) => {
    if (!active) {
      turn = 0
      return
    }
    const due = turn ? dueMirrors(inSight(eye), turn) : views
    sketched(() => due.forEach((view) => capture(renderer, view, car)))
    turn++
  }
}

export function dueMirrors(visible, turn) {
  const sides = visible.filter(({ name }) => name !== 'center')
  const center = visible.filter(({ name }) => name === 'center')
  return sides.length ? [...center, sides[turn % sides.length]] : center
}
