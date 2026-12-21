import * as T from 'three'

function limb(skin, points, sizes, flat = new T.Vector3(0, 1, 0)) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  const steps = points.length * 5
  const rings = []
  const across = new T.Vector3(),
    up = new T.Vector3()
  for (let i = 0; i <= steps + 2; i++) {
    const t = Math.min(1, Math.max(0, (i - 1) / steps))
    const closing = i === 0 || i === steps + 2 ? 0.02 : i === 1 || i === steps + 1 ? 0.8 : 1
    const center = curve.getPointAt(t),
      tangent = curve.getTangentAt(t)
    if (i === 0 || i === steps + 2) center.addScaledVector(tangent, (i ? 0.35 : -0.35) * sizes.at(i ? -1 : 0)[0])
    const at = t * (sizes.length - 1),
      k = Math.min(sizes.length - 2, Math.floor(at))
    const [wide, thin] = [0, 1].map((n) => T.MathUtils.lerp(sizes[k][n], sizes[k + 1][n], at - k) * closing)
    across.crossVectors(tangent, flat).normalize()
    up.crossVectors(across, tangent)
    rings.push(
      Array.from({ length: 18 }, (_, j) => {
        const a = (j / 18) * Math.PI * 2
        return center
          .clone()
          .addScaledVector(up, Math.sin(a) * wide)
          .addScaledVector(across, Math.cos(a) * thin)
          .toArray()
      }),
    )
  }
  return skin(rings)
}

export function drivingHands(interior, wheel, { add, orb, skin, finish, chrome, trim, seatX }) {
  const flesh = finish(0xd99a72),
    nail = finish(0xf0c3a6),
    sleeve = finish(0x2d5f86),
    hem = finish(0x24506f)
  for (const material of [flesh, sleeve, hem]) {
    material.shininess = 8
    material.specular.setHex(0x1c140f)
  }
  const axis = new T.Vector3(0, 0, 1)
  const updates = [-1, 1].map((side) => {
    const mirrored = (points) => points.map(([x, y, z]) => [side * x, y, z])
    const part = (points, sizes, material = flesh) =>
      add(limb(skin, mirrored(points), sizes), material, 0, 0, 0, wheel)
    part(
      [
        [0.268, -0.058, 0.068],
        [0.26, -0.04, 0.05],
        [0.249, -0.014, 0.03],
        [0.24, 0.006, 0.006],
        [0.238, 0.01, -0.018],
      ],
      [
        [0.027, 0.02],
        [0.029, 0.021],
        [0.039, 0.022],
        [0.043, 0.019],
        [0.039, 0.014],
      ],
    )
    for (let i = 0; i < 4; i++) {
      const y = 0.042 - i * 0.0212
      const r = [0.0098, 0.0102, 0.0098, 0.0086][i]
      part(
        [
          [0.241, y, 0.004],
          [0.237, y + 0.002, -0.02],
          [0.213, y + 0.003, -0.03],
          [0.187, y + 0.002, -0.022],
          [0.18, y, -0.004],
        ],
        [
          [r * 1.08, r * 1.08],
          [r * 1.1, r * 1.1],
          [r, r],
          [r * 0.96, r * 0.96],
          [r * 0.86, r * 0.86],
        ],
      )
      orb(r * 0.9, r * 0.75, r * 0.9, flesh, side * 0.247, y + 0.001, -0.008, wheel)
    }
    part(
      [
        [0.246, -0.012, 0.04],
        [0.229, 0.016, 0.043],
        [0.209, 0.046, 0.034],
        [0.196, 0.077, 0.022],
      ],
      [
        [0.018, 0.017],
        [0.0145, 0.0135],
        [0.0112, 0.0106],
        [0.0098, 0.0082],
      ],
    )
    const thumbnail = orb(0.0062, 0.0086, 0.0022, nail, side * 0.1965, 0.0765, 0.0305, wheel)
    thumbnail.rotation.set(-0.35, side * 0.25, side * 0.2)

    const forearm = new T.Group()
    interior.add(forearm)
    const along = (geometry, material, z) => add(geometry.rotateX(Math.PI / 2), material, 0, 0, z, forearm)
    const fabric = new T.CylinderGeometry(0.058, 0.037, 0.36, 28, 14, true)
    const { position } = fabric.attributes
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i)
      const a = Math.atan2(position.getZ(i), position.getX(i))
      const fold = 1 + 0.035 * Math.sin(y * 58 + 1.7 * Math.sin(a + side)) + 0.02 * Math.sin(a * 3 + y * 21)
      position.setX(i, position.getX(i) * fold)
      position.setZ(i, position.getZ(i) * fold * 0.88)
    }
    fabric.computeVertexNormals()
    along(fabric, sleeve, 0.235)
    along(new T.CylinderGeometry(0.0395, 0.0385, 0.03, 28), hem, 0.058)
    along(new T.CylinderGeometry(0.029, 0.026, 0.06, 24), flesh, 0.022)
    if (side < 0) {
      along(new T.CylinderGeometry(0.0305, 0.0302, 0.017, 28), trim, 0.03)
      const watch = add(new T.CylinderGeometry(0.0155, 0.0165, 0.008, 28), chrome, 0.004, 0.031, 0.03, forearm)
      watch.rotation.z = -0.12
      add(new T.CylinderGeometry(0.0125, 0.0125, 0.009, 28), trim, 0.0045, 0.0318, 0.03, forearm).rotation.z = -0.12
    }
    const elbow = new T.Vector3(seatX + side * 0.29, 0.68, 0.2)
    const wrist = new T.Vector3(),
      direction = new T.Vector3()
    return () => {
      wrist.set(side * 0.268, -0.058, 0.066).applyQuaternion(wheel.quaternion).add(wheel.position)
      forearm.position.copy(wrist)
      forearm.quaternion.setFromUnitVectors(axis, direction.copy(elbow).sub(wrist).normalize())
    }
  })
  return { materials: [flesh, sleeve, hem], update: () => updates.forEach((place) => place()) }
}
