import { facadeFor } from './facades.js'

const inside = ({ x, z }, { cx, cz, rx, rz }) => ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 < 1

const districts = {
  italia: { cx: -1420, cz: 2050, rx: 520, rz: 620 },
  bellavista: { cx: -2300, cz: 560, rx: 420, rz: 440 },
  pedroDeValdivia: { cx: 60, cz: 700, rx: 330, rz: 760 },
}

const casonas = [
  [0xf0ebdf, 0x343b45],
  [0x56706a, 0x2c3a37],
  [0xdf9a2a, 0x27437a],
  [0x33353a, 0x222327],
  [0x99413a, 0xe9dcc6],
  [0x9fb4ac, 0xf1ece0],
  [0xc98a6b, 0xf1e6d3],
  [0x5f7488, 0xe8e6df],
  [0xe6d3a8, 0x7a4a34],
  [0xc7c2b8, 0x55524d],
]
const pick = (list, random) => list[Math.floor(random() * list.length)]

export const districtAt = (spot) => Object.keys(districts).find((name) => inside(spot, districts[name])) ?? null

export function characterOf(spot, floors, random) {
  const district = districtAt(spot)
  if ((district === 'italia' || district === 'bellavista') && floors <= 2) {
    const [tone, trim] = pick(casonas, random)
    return { style: pick(['casona', 'casona', 'classic', 'brick'], random), tone, trim, historic: true }
  }
  if (district === 'pedroDeValdivia' && floors <= 4) {
    const style = pick(['brick', 'brick', 'plaster', 'classic'], random)
    return { style, tone: style === 'brick' ? pick([0x8e4a38, 0x9b553f, 0x7d4032], random) : pick([0xe8e3d8, 0xd9cfbd], random), trim: 0xddd6c8, slate: random() < 0.6 }
  }
  const { style, tone } = facadeFor(floors, random)
  return { style, tone, trim: style === 'concrete' ? 0xa9a59b : 0xd9d3c7 }
}
