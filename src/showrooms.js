import { models } from './fleet.js'
import { flatQuad } from './greenery.js'
import { point } from './rules.js'
import { pavement } from './terrain.js'

const dealers = new Map([
  ['Guillermo Morales', [0x16386b, 'Jeep', 'compass', 'compass', 'l200', 'tucson']],
  ['Red Cars Bilbao', [0x202126, 'SEMINUEVOS & USADOS', 'yaris', 'tiggo']],
  ['Dumay', [0x212427, 'Mazda', 'cx5', 'mazda3', 'jimny', 'swift']],
  ['Suzuki Chile', [0x164387, 'SUZUKI', 'jimny', 'swift', 'baleno']],
  ['Renault', [0x191919, 'RENAULT', 'duster', 'clio']],
  ['Nissan', [0xb41838, 'NISSAN', 'tiida']],
  ['BMW Motors Chile', [0x243147, 'BMW', 'serie3']],
  ['Peugeot', [0x152534, 'PEUGEOT', 'p208']],
  ['Honda', [0xb6212a, 'HONDA', 'civic']],
  ['Toyota', [0xc41c2d, 'TOYOTA', 'corolla', 'rav4']],
  ['Mitsubishi', [0x212327, 'MITSUBISHI', 'l200']],
  ['Ford', [0x123969, 'FORD', 'ranger']],
  ['Kia Motors', [0x20252c, 'KIA', 'seltos', 'morning']],
  ['Hyundai', [0x123660, 'HYUNDAI', 'tucson', 'accent']],
  ['Chevrolet', [0x282b2d, 'CHEVROLET', 'groove', 'sail']],
])
const paints = [0xf3f5f5, 0x973135, 0x535960, 0xd0d3d3]
export const isDealer = (name) => dealers.has(name)

function platform(model) {
  const { length, width } = models[model]
  return { length: length + 0.24, width: width + 0.28 }
}

export function showroomAt(door, name, clear) {
  const [tone, marque, ...stock] = dealers.get(name)
  const cars = []
  const yaw = Math.atan2(door.dx, -door.dz)
  const count = door.wide >= 26 ? 4 : 2
  for (let i = 0; i < count; i++) {
    const model = stock[i % stock.length]
    const { length, width } = platform(model)
    const side = i % 2 ? 1 : -1
    const offset = side * (Math.min(4.35, door.wide / 4 + 0.62) + Math.floor(i / 2) * 5.7)
    for (const angle of [0.23, 0.75, 1.22, Math.PI / 2]) {
      const reach = 0.21 + (length * Math.cos(angle) + width * Math.sin(angle)) / 2
      if (Math.abs(offset) + (length * Math.sin(angle) + width * Math.cos(angle)) / 2 > door.wide / 2) continue
      const center = point(door, reach, offset)
      const heading = yaw - side * angle
      const pose = { ...center, dx: Math.sin(heading), dz: -Math.cos(heading) }
      const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) =>
        point(pose, u * length / 2, v * width / 2),
      )
      if (!corners.every(clear)) continue
      const paint = i === 1 && marque === 'Jeep' ? 0xf3de52 : paints[i]
      cars.push({
        ...pose, yaw: heading, model, paint, seed: door.seed * 17 + i, parked: true, ground: pavement + 0.034,
        closed: true, path: corners.map(({ x, z }) => [x, z]),
      })
      break
    }
  }
  return { name, tone, marque, cars, edge: door.edge }
}

export function drawShowroom({ solid, detail, lights, signs, pool }, wall, showroom) {
  const { name, tone, marque, cars, edge } = showroom
  const { w, yaw } = wall
  const block = (t, depth, low, width, height, thick, color, batch = solid) => {
    const p = point(wall, depth, t)
    batch.block(p.x, low, p.z, width, height, thick, color, yaw)
  }
  const metal = 0xc0c3c4
  const used = name === 'Red Cars Bilbao'
  const ink = used ? 0xf0d087 : 0xffffff
  const bays = Math.ceil(w / 5)
  for (const side of [-1, 1]) {
    block(side * (w / 2 - 0.29), 0.15, 0, 0.58, 3.7, 0.44, metal)
    block(side * 0.97, 0.14, 0, 0.09, 2.7, 0.15, metal)
    block(side * 0.12, 0.21, 0.85, 0.04, 0.68, 0.05, metal, detail)
    block(side * (w / 4 + 0.5), 0.06, 1.08, w / 2 - 1, 0.12, 0.035, 0xafbec6)
  }
  block(0, 0.12, 2.65, 2.04, 0.1, 0.2, metal)
  block(0, 0.1, 0, 0.048, 2.65, 0.12, metal)
  block(0, 0.26, 3.3, w, 1.25, 0.78, tone)
  block(0, 0.28, 4.55, w, 0.16, 0.83, used ? ink : metal)
  if (marque === 'Jeep' || used) {
    const panels = Math.ceil(w / 2.7)
    const y = used ? 2.75 : 4.71
    for (let i = 0; i < panels; i++)
      block((i + 0.5) * w / panels - w / 2, 0.25, y, w / panels - 0.018, used ? 0.55 : 1.15, 0.7, 0xe4e4df)
    if (used)
      for (let t = -w / 2 + 0.1; t < w / 2; t += 0.17) block(t, 0.61, y, 0.025, 0.55, 0.034, metal, detail)
  }
  if (edge > 3.5) block(0, (edge - 3.31) / 2, 0, 2.1, pavement - 0.005, edge - 3.31, 0xb6b6ae)
  for (let i = 0; i < bays; i++) {
    const offset = -w / 2 + (i + 0.5) * w / bays
    block(offset, 0.39, 3.26, 1.4, 0.035, 0.19, 0xfff6d9, lights)
    flatQuad(pool, wall, 0, 4.5, offset, 6.8, pavement + 0.066, 0x91a0ad)
  }
  const sign = (label, t, half, high, y) =>
    signs.add({ name: label, colors: [tone, ink], letters: '700 45px Arial, sans-serif' }, wall, { t, y, half, high, out: 0.68 })
  sign(used ? name.toUpperCase() : name, 0, Math.min(5.2, w * 0.41), used ? 0.76 : 1.03, used ? 3.77 : 3.42)
  if (used) sign(marque, 0, 3.1, 0.39, 3.34)
  else if (w > 19.5) {
    sign(name.toUpperCase() === marque ? 'VENTAS' : marque, 2.36 - w / 2, 1.92, 0.78, 3.54)
    sign('SEMINUEVOS', w / 2 - 2.36, 1.92, 0.5, 3.67)
  }
  for (const car of cars) {
    const { length, width } = platform(car.model)
    solid.block(car.x, 0, car.z, width, car.ground - 0.015, length, 0x8e908a, car.yaw)
    flatQuad(solid, car, -length / 2, length / 2, 0, width, car.ground, used ? 0x979899 : 0x638149)
  }
}
