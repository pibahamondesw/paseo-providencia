export const tenantsBeside = (tenants, start, spare, w) => {
  const middle = start + spare / 2 - w / 2
  return tenants.filter(({ t }) => (middle < 0 ? t < 0 : t >= 0)).map(({ t, sign }) => ({ t: Math.max(-spare / 2, Math.min(spare / 2, t - middle)), sign }))
}

const widestShop = 11
const narrowestUnit = 3.4
const unitsIn = (spare) => (spare > 1.8 ? Math.max(1, Math.floor(spare / narrowestUnit)) : 0)

export function mustShareFront(tenants, w) {
  const spare = (w - Math.min(w - 0.12, widestShop)) / 2
  const left = tenants.filter(({ t }) => t < 0).length
  return Math.max(left, tenants.length - left) > unitsIn(spare)
}

export const tenantsOfLot = (tenants, middle, size) =>
  tenants.filter(({ t }) => t >= middle - size / 2 && t < middle + size / 2).map(({ t, sign }) => ({ t: t - middle, sign }))

export function streetWalls(pos, network) {
  return pos.map((a, i) => {
    const d = pos[(i + 1) % pos.length]
    const w = Math.hypot(d.x - a.x, d.y - a.y)
    if (!w) return null
    const [dx, dz] = [(d.x - a.x) / w, (d.y - a.y) / w]
    const x = (a.x + d.x) / 2,
      z = (a.y + d.y) / 2
    const near = network.closest(x, z, null, true)
    const facesStreet = !!near && (-near.rx * dz + near.rz * dx) / (near.distance || 1) > 0.5
    return { i, a, x, z, dx, dz, w, near, facesStreet }
  })
}

export function rentWalls(walls, tenants) {
  const rented = new Map()
  const open = walls.filter((wall) => wall?.facesStreet && wall.near.edge < 14 && wall.w > 3.4)
  for (const sign of tenants) {
    let best
    for (const wall of open) {
      const along = (sign.x - wall.a.x) * wall.dx + (sign.z - wall.a.y) * wall.dz
      const t = Math.max(0, Math.min(wall.w, along))
      const d = Math.hypot(sign.x - wall.a.x - wall.dx * t, sign.z - wall.a.y - wall.dz * t)
      if (d < (best?.d ?? Infinity)) best = { d, i: wall.i, t: t - wall.w / 2 }
    }
    if (best) rented.set(best.i, [...(rented.get(best.i) ?? []), { t: best.t, sign }])
  }
  return rented
}

export function civicWall(walls, entrance) {
  const reach = ({ near, w }) => near.edge - Math.min(w, 24) * 0.8
  const main = entrance && walls.find((wall) => wall && Math.hypot(entrance.x - wall.x, entrance.z - wall.z) < 0.05)
  return (main ?? walls.filter((wall) => wall?.facesStreet && wall.w > 5).sort((p, q) => reach(p) - reach(q))[0])?.i
}
