import * as T from 'three'
import { elevation } from './terrain.js'
import { streetMirror } from './atmosphere.js'

const reach = 170
const sharpness = [720, 450]
const dry = 0.04

const nothing = new T.DataTexture(new Uint8Array(4), 1, 1)
nothing.needsUpdate = true
streetMirror.image.value = nothing

export function groundPlane({ x, z }, plane = new T.Plane()) {
  const reachOut = 6
  const east = (elevation(x + reachOut, z) - elevation(x - reachOut, z)) / (2 * reachOut),
    south = (elevation(x, z + reachOut) - elevation(x, z - reachOut)) / (2 * reachOut)
  plane.normal.set(-east, 1, -south).normalize()
  plane.constant = -plane.normal.dot(new T.Vector3(x, elevation(x, z), z))
  return plane
}

const mirrored = (point, plane) => point.addScaledVector(plane.normal, -2 * plane.distanceToPoint(point))

export function lookFromBelow(eye, plane, below) {
  const at = eye.getWorldPosition(new T.Vector3())
  const ahead = new T.Vector3(0, 0, -1).applyQuaternion(eye.quaternion).add(at)
  below.up.set(0, 1, 0).applyQuaternion(eye.quaternion).reflect(plane.normal)
  below.position.copy(mirrored(at, plane))
  below.lookAt(mirrored(ahead, plane))
  Object.assign(below, { fov: eye.fov, aspect: eye.aspect, near: eye.near, far: reach })
  below.updateProjectionMatrix()
  below.updateMatrixWorld()
  return below
}

function keepAboveGround(camera, plane) {
  const local = plane.clone().applyMatrix4(camera.matrixWorldInverse)
  const cut = new T.Vector4(local.normal.x, local.normal.y, local.normal.z, local.constant + 0.03)
  const { elements } = camera.projectionMatrix
  const corner = new T.Vector4(
    (Math.sign(cut.x) + elements[8]) / elements[0],
    (Math.sign(cut.y) + elements[9]) / elements[5],
    -1,
    (1 + elements[10]) / elements[14],
  )
  cut.multiplyScalar(2 / cut.dot(corner))
  elements[2] = cut.x
  elements[6] = cut.y
  elements[10] = cut.z + 1
  elements[14] = cut.w
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}

const toTexture = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)

export function wetStreets(scene) {
  const target = new T.WebGLRenderTarget(...sharpness, {
    colorSpace: T.SRGBColorSpace,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const below = new T.PerspectiveCamera()
  const plane = new T.Plane()
  const background = new T.Color()
  let resting = false

  function capture(renderer, camera, car) {
    camera.updateMatrixWorld()
    lookFromBelow(camera, groundPlane(car, plane), below)
    streetMirror.lens.value.copy(toTexture).multiply(below.projectionMatrix).multiply(below.matrixWorldInverse)
    keepAboveGround(below, plane)
    const shadows = renderer.shadowMap.autoUpdate
    const opacity = renderer.getClearAlpha()
    renderer.getClearColor(background)
    renderer.shadowMap.autoUpdate = false
    renderer.setClearColor(0x000000, 0)
    streetMirror.image.value = nothing
    streetMirror.capturing.value = 1
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene, below)
    renderer.setRenderTarget(null)
    streetMirror.capturing.value = 0
    streetMirror.image.value = target.texture
    renderer.setClearColor(background, opacity)
    renderer.shadowMap.autoUpdate = shadows
  }

  return (renderer, camera, car, wet) => {
    streetMirror.strength.value = wet > dry ? 1 : 0
    if (wet <= dry) return
    resting = !resting
    if (resting || streetMirror.image.value === nothing) capture(renderer, camera, car)
  }
}
