import { doorHigh } from './doors.js'
import { chile, drawFlag, flagOf } from './flags.js'
import { glassDoor } from './frontage.js'
import { mason } from './masonry.js'

const serif = '700 46px "Times New Roman", Georgia, serif',
  plain = '700 44px "Helvetica Neue", Arial, sans-serif',
  wideSans = '600 44px Futura, "Avenir Next", Arial'
const wood = 0x5b3a28,
  darkGlass = 0x2b3f52,
  metal = 0x34383c,
  stone = 0xd9d0bd,
  gold = 0xd2ab4a

const looks = {
  school: [
    { style: 'schoolhouse', tone: 0xefece4, trim: 0xd8d3c7 },
    { style: 'schoolhouse', tone: 0xe9d6a6, trim: 0xb06a45 },
    { style: 'brick', tone: 0x9c5a43, trim: 0xe3ded2 },
    { style: 'schoolhouse', tone: 0xdcd7ca, trim: 0x8f4a38 },
  ],
  university: [
    { style: 'ribbon', tone: 0xd8d3c8, trim: 0xb9b3a6 },
    { style: 'brick', tone: 0x8a4a38, trim: 0xd8d0c0 },
    { style: 'concrete', tone: 0xb7b2a7, trim: 0x98968f },
  ],
  hospital: [{ style: 'clinical', tone: 0xf2f3f1, trim: 0xdfe4e4 }],
  clinic: [{ style: 'clinical', tone: 0xf2f3f1, trim: 0xdfe4e4 }],
  government: [
    { style: 'ashlar', tone: 0xe4dccb, trim: 0xd2c8b2 },
    { style: 'concrete', tone: 0xb7b2a7, trim: 0x98968f },
  ],
  theatre: [{ style: 'ashlar', tone: 0xe0d5bf, trim: 0xd2c8b2 }],
  police: [{ style: 'plaster', tone: 0xf3f2ec, trim: 0x0b6b3a }],
  fire: [{ style: 'plaster', tone: 0xf1ece2, trim: 0xb3202a }],
  culture: [
    { style: 'casona', tone: 0xe9dfc8, trim: 0xf4f0e6 },
    { style: 'classic', tone: 0xc98f6d, trim: 0xf4f0e6 },
  ],
  embassy: [
    { style: 'classic', tone: 0xf0ece1, trim: 0xfaf8f2 },
    { style: 'plaster', tone: 0xe6e0d4, trim: 0xf2eee4 },
  ],
}
const bespoke = [
  [/campus oriente/i, { style: 'brick', tone: 0x8f5f48, trim: 0xd9c9ae }],
  [/lastarria|teatro nescaf/i, { style: 'schoolhouse', tone: 0xf3f1ea, trim: 0xe2ded2 }],
  [/hospital del salvador/i, { style: 'ashlar', tone: 0xf4f2ec, trim: 0xfaf8f2 }],
  [/municipalidad de providencia/i, { style: 'ashlar', tone: 0xe9dcc0, trim: 0xf3ead6 }],
]

export function civicLook([name, kind], seed) {
  const own = bespoke.find(([pattern]) => pattern.test(name))?.[1]
  const options = looks[kind]
  return own ?? (options ? options[Math.floor(seed * 97) % options.length] : null)
}

export const isTemple = (civic) => civic?.[1] === 'church'

const ground = (edge) => Math.max(0, Math.min(3, edge - 3.6))
const overhang = (edge) => Math.max(0.35, Math.min(2.6, edge - 0.9))
const textHalf = (name, high, limit) => Math.min(limit, Math.max(high, name.length * high * 0.3))

function letters(scene, name, { t = 0, y, out, high = 0.6, ink = metal, font = plain, limit = scene.w / 2 - 0.4 }) {
  scene.signs.add({ name, colors: [0xffffff, ink], letters: font }, scene.wall, { t, y, out, high, half: textHalf(name, high, limit) })
}

function nameband(scene, name, options) {
  const { high = 0.5, y = 3.34, font = plain, ink = metal, limit = 7 } = options
  const half = textHalf(name, high, Math.min(scene.w / 2 - 0.4, limit))
  scene.kit.block(0, 0.05, y - 0.08, half * 2 + 0.4, high + 0.2, 0.1, scene.look?.style === 'brick' ? 0xe5dccb : 0xefebe2)
  letters(scene, name, { y, out: 0.12, high, font, ink, limit: half })
}

function board(scene, name, { t = 0, y, out, high = 0.6, back, ink = 0xffffff, limit = scene.w / 2 - 0.4, seed = 0.5 }) {
  scene.signs.add({ name, colors: [back, ink], seed, kind: 5 }, scene.wall, { t, y, out, high, half: textHalf(name, high * 1.15, limit) })
}

function flagpole({ kit, edge, h, w }, look = chile, t = Math.min(w / 2 - 0.6, 4.2)) {
  const yard = ground(edge)
  if (yard > 1) drawFlag(kit, t, yard, 7.2, look, { wide: 1.7, pole: 7.1 })
  else drawFlag(kit, t, -0.35, h + 3, look, { wide: 1.5, pole: 3 })
}

function doors({ kit, batches, wall }, { half = 0.95, frame = metal, room = 'bank' } = {}) {
  glassDoor(batches, wall, { room, out: 0.14, half, frame, top: 2.75 })
  kit.block(0, 0.4, 0, half * 2 + 0.6, 0.15, 0.8, 0xb9b6a8)
}

function canopy({ kit, edge }, { wide, y = 3, tone = 0xe6e2d8, posts = true, thick = 0.2 }) {
  const reach = overhang(edge)
  kit.block(0, reach / 2, y, wide, thick, reach, tone)
  kit.block(0, reach / 2, y - 0.04, wide * 0.5, 0.04, 0.2, 0xfff1cf, kit.lights)
  if (posts && ground(edge) > 0.8) for (const side of [-1, 1]) kit.block(side * (wide / 2 - 0.2), Math.min(reach, ground(edge)) - 0.15, 0, 0.16, y, 0.16, tone)
  return reach
}

function portico(scene, { wide, high, tone, pairs = 2 }) {
  const { kit, edge } = scene
  const deep = Math.max(0.5, ground(edge))
  for (let step = 0; step < 3; step++) kit.block(0, deep / 2 + 0.45 - step * 0.15, step * 0.14, wide + 0.9 - step * 0.3, 0.14, deep + 0.9 - step * 0.3, 0xcac5ba)
  const inner = 1.45
  for (const side of [-1, 1])
    for (let i = 0; i < pairs; i++) {
      const middle = side * (inner + ((wide / 2 - 0.55 - inner) * i) / Math.max(1, pairs - 1))
      for (const beside of [-0.32, 0.32]) kit.column(middle + beside, deep - 0.25, 0.42, high - 0.42, 0.23, tone)
    }
  kit.block(0, deep / 2, high, wide + 0.2, 0.75, deep + 0.3, tone)
  kit.block(0, deep / 2 + 0.05, high + 0.75, wide + 0.6, 0.16, deep + 0.6, tone)
  return deep + 0.15
}

function schoolFront(scene) {
  const { name, w, seed } = scene
  const wide = Math.min(w, 7)
  doors(scene, { half: 1.15, room: 'books' })
  const reach = canopy(scene, { wide, tone: seed % 0.3 < 0.15 ? 0xe6e2d8 : 0xb9b3a6 })
  if (scene.h > 5.4) nameband(scene, name.toUpperCase(), { font: wideSans })
  else board(scene, name, { y: 3.22, out: reach + 0.02, high: 0.5, back: 0x25405f, limit: wide / 2 })
  flagpole(scene)
  return wide
}

function arcadeFront(scene) {
  const { kit, name, w, look } = scene
  const wide = Math.min(w, 13)
  const spring = 2.5
  for (const side of [-1, 0, 1]) kit.arch(side * 3.6, { wide: 2.5, spring, out: 0.06, trim: look.trim, fill: side ? 0x2a2420 : 0x3b2c22 })
  doors(scene, { half: 0.8, frame: wood })
  letters(scene, name, { y: 4.2, out: 0.1, high: 0.55, font: serif, limit: wide / 2 })
  flagpole(scene, chile, 5.6)
  return wide
}

function universityFront(scene) {
  const { name, w, h } = scene
  const wide = Math.min(w, 8)
  doors(scene, { half: 1.3 })
  const reach = canopy(scene, { wide, tone: metal, thick: 0.28 })
  if (h > 5.4) nameband(scene, name, { high: 0.6 })
  else board(scene, name, { y: 3.3, out: reach, high: 0.5, back: 0x1c2f52, limit: wide / 2 })
  flagpole(scene)
  return wide
}

function medicalCross({ kit }, t, y, out, tone) {
  kit.block(t, out, y, 1.1, 1.1, 0.12, 0xffffff)
  for (const [wide, high] of [[0.8, 0.28], [0.28, 0.8]]) kit.block(t, out + 0.08, y + 0.55 - high / 2, wide, high, 0.06, tone, kit.lights)
}

function hospitalFront(scene) {
  const { name, w, h, kind, seed } = scene
  const wide = Math.min(w, kind === 'hospital' ? 12 : 8)
  const redSalud = /redsalud/i.test(name)
  const accent = redSalud ? 0x006d82 : [0x1c78b4, 0x138a7d, 0x20508f, 0x5b9a3c][Math.floor(seed * 41) % 4]
  doors(scene, { half: 1.4, frame: 0xd9dee0, room: 'pharmacy' })
  const reach = canopy(scene, { wide, tone: 0xf3f4f2, thick: 0.62, y: 2.85 })
  if (redSalud) {
    board(scene, 'RedSalud', { y: 2.9, out: reach + 0.02, high: 0.53, back: accent, limit: wide / 2 - 0.6 })
    nameband(scene, 'Centro Médico y Dental', { y: 3.63, high: 0.42, ink: accent })
    scene.kit.block(-wide / 2 + 0.32, reach + 0.03, 3, 0.42, 0.15, 0.04, 0x54cec4)
    scene.kit.block(-wide / 2 + 0.32, reach + 0.04, 2.865, 0.15, 0.42, 0.04, 0x54cec4)
  } else board(scene, kind === 'hospital' ? 'URGENCIA' : name, { y: 2.9, out: reach + 0.01, high: 0.52, back: kind === 'hospital' ? 0xc4161c : accent, limit: wide / 2 - 0.1 })
  medicalCross(scene, wide / 2 + (w - wide > 3 ? 1 : -0.8), h > 5 ? 3.7 : 1.4, 0.1, accent)
  if (h > 5.4 && kind === 'hospital') nameband(scene, name, { y: 3.6, high: 0.6, ink: accent, limit: Math.min(wide / 2 - 1.5, 7) })
  return wide
}

function porticoFront(scene) {
  const { kit, name, w, h, look } = scene
  const wide = Math.min(w - 0.6, 11.5)
  const high = Math.max(3.3, Math.min(6.4, h - 1.3))
  doors(scene, { half: 1.2, frame: wood })
  const front = portico(scene, { wide, high, tone: look.trim, pairs: wide > 9 ? 2 : 1 })
  letters(scene, name.toUpperCase(), { y: high + 0.1, out: front + 0.02, high: 0.55, font: serif, limit: wide / 2 - 0.2 })
  for (let step = 0; step < 3; step++) kit.block(0, 0.3, h + step * 0.55, wide - step * 2.6, 0.55, 0.6, look.trim)
  kit.round(0, h + 0.85, 0.5, 0.62, gold)
  flagpole(scene, chile, Math.min(w / 2 - 0.5, wide / 2 + 1.2))
  return Math.min(w, wide + 0.6)
}

function governmentFront(scene) {
  if (scene.h > 6 && scene.w > 8 && scene.look.style === 'ashlar') return porticoFront(scene)
  const { kit, name, w, h } = scene
  const wide = Math.min(w, 8)
  doors(scene, { half: 1.2 })
  const reach = canopy(scene, { wide, tone: 0xd8d2c4, thick: 0.5, y: 2.9, posts: false })
  if (h > 5) nameband(scene, name, { y: 3.5 })
  else board(scene, name, { y: 2.93, out: reach + 0.01, high: 0.44, back: 0x0f4c9a, limit: wide / 2 })
  kit.block(wide / 2 - 0.8, reach + 0.02, 2.92, 0.36, 0.42, 0.05, 0x0f69b4)
  kit.block(wide / 2 - 1.16, reach + 0.02, 2.92, 0.36, 0.42, 0.05, 0xd2232a)
  flagpole(scene)
  return wide
}

function embassyFront(scene) {
  const { kit, name, w, h } = scene
  const wide = Math.min(w, 5)
  doors(scene, { half: 0.8, frame: wood, room: 'deco' })
  canopy(scene, { wide: 3.2, tone: 0xf4f1e8, thick: 0.22 })
  kit.block(1.55, 0.1, 1.35, 0.7, 0.9, 0.06, gold)
  kit.round(1.55, 2, 0.17, 0.15, 0x7a5b1c)
  const mark = flagOf(name)
  flagpole(scene, mark, Math.min(w / 2 - 0.6, 3))
  if (h > 5) nameband(scene, name, { high: 0.4, font: serif, ink: 0x6d5320, limit: 4.5 })
  return wide
}

const showColors = [0x1c7f86, 0x24303c, 0xb4232c, 0xd9c6b0, 0xc98d23, 0x4b2a5e, 0x15171a]
const shows = ['CONCIERTO', 'EN VIVO', 'TEMPORADA', 'DANZA', 'JAZZ', 'ÓPERA', 'ESTRENO']
function theatreFront(scene) {
  const { kit, name, w, h, seed } = scene
  const wide = Math.min(w, 20)
  doors(scene, { half: 1.3, room: 'bar' })
  for (const side of [-1, 1])
    for (let t = 2.5; t + 0.9 < wide / 2; t += 2.5) {
      kit.block(side * t, 0.08, 0.1, 1.7, 2.6, 0.16, 0x1a1a1c)
      kit.block(side * t, 0.17, 0.7, 1.3, 1.8, 0.04, showColors[Math.floor(seed * 50 + t) % showColors.length])
    }
  const reach = overhang(scene.edge)
  kit.block(0, reach / 2, 2.95, wide, 0.26, reach, 0x17181a)
  kit.block(0, reach - 0.06, 3.2, wide, 0.86, 0.12, 0x17181a)
  for (let t = -wide / 2 + 0.9; t < wide / 2 - 0.6; t += 1.5) kit.block(t, reach / 2, 2.92, 0.16, 0.03, 0.16, 0xffe2a8, kit.lights)
  if (/san\s*ginés/i.test(name)) {
    board(scene, name.toUpperCase(), { y: 3.23, out: reach + 0.03, high: 0.78, back: 0x19181c, limit: wide / 2 - 0.12 })
    for (const side of [-1, 1]) {
      kit.block(side * (wide / 2 - 0.18), 0.15, 0, 0.32, 2.95, 0.3, 0x8e2727)
      for (let i = 0; i < 8; i++) kit.block(side * (wide / 2 - 0.18), 0.32, 0.5 + i * 0.3, 0.07, 0.07, 0.06, 0xffdd90, kit.lights)
    }
    return wide
  }
  const count = Math.max(2, Math.floor(wide / 3))
  for (let i = 0; i < count; i++) {
    const back = showColors[(i + Math.floor(seed * 31)) % showColors.length]
    board(scene, shows[(i + Math.floor(seed * 17)) % shows.length], { t: -wide / 2 + ((i + 0.5) * wide) / count, y: 3.24, out: reach + 0.02, high: 0.76, back, ink: back === 0xd9c6b0 ? 0x24303c : 0xffffff, limit: wide / count / 2 - 0.04, seed: seed + i * 0.13 })
  }
  if (h > 6) {
    for (let t = -wide / 2 + 1; t < wide / 2; t += 2.2) kit.block(t, -0.55, h, 0.06, 1.75, 0.06, metal)
    kit.block(0, -0.55, h + 0.36, wide - 1, 0.05, 0.05, metal)
    letters(scene, name.toUpperCase(), { y: h + 0.4, out: -0.45, high: 1.35, ink: 0xc93a3a, font: serif, limit: wide / 2 - 0.2 })
  } else letters(scene, name, { y: h - 0.05, out: 0.2, high: 0.9, ink: 0xc93a3a, font: serif, limit: wide / 2 - 0.2 })
  return wide
}

function policeFront(scene) {
  const { kit, name, w, h } = scene
  const wide = Math.min(w, 9)
  const detectives = /investigaciones|pdi/i.test(name)
  const tone = detectives ? 0x15315f : 0x0b6b3a
  doors(scene, { half: 1, frame: tone })
  kit.block(0, 0.08, 2.85, w, 0.8, 0.16, tone)
  board(scene, detectives ? 'POLICÍA DE INVESTIGACIONES' : 'CARABINEROS DE CHILE', { y: 2.95, out: 0.18, high: 0.6, back: tone, limit: wide / 2 - 0.2 })
  if (h > 5) nameband(scene, name.toUpperCase(), { y: 3.75, ink: tone, limit: 6 })
  kit.block(0, 0.05, 0, w, 0.9, 0.1, tone)
  for (const side of [-1, 1]) kit.block(side * 1.5, 0.25, 2.1, 0.22, 0.4, 0.22, detectives ? 0x9fc4ff : 0x7ff0a8, kit.lights)
  flagpole(scene)
  return wide
}

function fireFront(scene) {
  const { kit, batches, name, w, h } = scene
  const gates = Math.max(1, Math.min(3, Math.floor((w - 2.2) / 4)))
  const high = Math.min(3.3, h - 0.9)
  const wide = Math.min(w, gates * 4 + 0.6)
  for (let i = 0; i < gates; i++) {
    const t = (i - (gates - 1) / 2) * 4
    kit.block(t, 0.07, 0, 3.7, high + 0.2, 0.14, 0xe9e4d8)
    kit.block(t, 0.12, 0.05, 3.3, high, 0.14, 0xb3202a)
    for (let y = 0.7; y < high; y += 0.7) kit.block(t, 0.2, y, 3.3, 0.04, 0.03, 0x7c141b, batches.detail)
    kit.block(t, 0.2, high * 0.58, 2.8, 0.5, 0.03, darkGlass)
  }
  board(scene, name, { y: Math.min(high + 0.26, h - 0.55), out: 0.2, high: 0.54, back: 0xb3202a, ink: 0xffe9b0, limit: wide / 2 })
  flagpole(scene, chile, wide / 2 - 0.2)
  return wide
}

function hotelFront(scene) {
  const { kit, name, w, h, seed } = scene
  const wide = Math.min(w, 7)
  const tone = [0x1e1f22, 0x5b1f2a, 0x23364a, 0x6d5320][Math.floor(seed * 53) % 4]
  doors(scene, { half: 1.4, frame: gold, room: 'deco' })
  const reach = canopy(scene, { wide: Math.min(wide, 5.5), tone, thick: 0.6, y: 2.85, posts: false })
  board(scene, name, { y: 2.9, out: reach + 0.01, high: 0.5, back: tone, ink: 0xf3dfb8, limit: Math.min(wide, 5.5) / 2 - 0.05 })
  for (const side of [-1, 1]) kit.block(side * 1.9, 0.6, 0, 0.55, 0.7, 0.55, 0x3a3c3e)
  if (h > 14) letters(scene, name.toUpperCase(), { y: h - 1.6, out: 0.16, high: 1.3, ink: 0xf4efe2, font: wideSans, limit: w / 2 - 0.4 })
  drawFlag(kit, 2.2, -0.35, h + 3, chile, { wide: 1.5, pole: 3 })
  return wide
}

function cultureFront(scene) {
  const { kit, name, w, h, seed } = scene
  const wide = Math.min(w, 7)
  doors(scene, { half: 1.1, frame: wood, room: 'books' })
  canopy(scene, { wide: 3.4, tone: metal, thick: 0.12, posts: false })
  const high = Math.min(h - 1.6, 4.2)
  if (high > 2)
    for (const side of [-1, 1]) kit.block(side * (wide / 2 - 0.6), 0.5, 2.7, 0.06, high - 1, 0.8, showColors[Math.floor(seed * 60 + side + 1) % showColors.length])
  letters(scene, name, { y: Math.min(3.45, h - 0.8), out: 0.14, high: 0.56, font: wideSans, limit: Math.min(w / 2 - 0.4, 5.5) })
  return wide
}

function officeFront(scene) {
  const { kit, name, w } = scene
  const wide = Math.min(w, 6.5)
  doors(scene, { half: 1.4, room: 'deco' })
  const reach = canopy(scene, { wide, tone: 0xc9ccca, thick: 0.4, y: 2.9, posts: false })
  letters(scene, name, { y: 2.92, out: reach + 0.02, high: 0.38, limit: wide / 2 - 0.1 })
  for (const side of [-1, 1]) kit.block(side * (wide / 2 - 0.6), 0.55, 0, 0.8, 0.55, 0.5, 0x77736b)
  return wide
}

const porticoed = /^hospital del salvador|^ilustre municipalidad/i
const fronts = {
  school: schoolFront,
  university: (scene) => (/campus oriente/i.test(scene.name) ? arcadeFront(scene) : universityFront(scene)),
  hospital: hospitalFront,
  clinic: hospitalFront,
  government: governmentFront,
  embassy: embassyFront,
  theatre: theatreFront,
  police: policeFront,
  fire: fireFront,
  hotel: hotelFront,
  culture: cultureFront,
  office: officeFront,
}

export function civicFront(batches, wall, { civic: [name, kind], look, edge, h, seed, signs }) {
  const scene = { batches, wall, kit: mason(batches, wall), w: wall.width, name, kind, look, edge, h, seed: seed % 1, signs }
  return { width: Math.min(wall.width, (porticoed.test(name) ? porticoFront : fronts[kind])(scene)) }
}

const faiths = [
  [/mezquita/i, 'mosque'],
  [/templo de santiago/i, 'spire'],
  [/ortodox/i, 'orthodox'],
  [/sinagoga|israelita/i, 'synagogue'],
  [/evang|bautista|metodista|luteran|alianza|santos de los|pentecostal|community|visi[oó]n|dios$/i, 'chapel'],
]
export const faithOf = (name) => faiths.find(([pattern]) => pattern.test(name))?.[1] ?? 'parish'

const templeTones = [
  { tone: 0xf1ebdc, trim: 0xfaf6ec },
  { tone: 0x9c5a43, trim: 0xe5dccb, brick: true },
  { tone: 0xe6cf9f, trim: 0xf7efdc },
  { tone: 0xd8cdb8, trim: 0xece4d2 },
]
export function templeLook([name], seed) {
  if (/templo de santiago/i.test(name)) return { tone: 0xeceae4, trim: 0xf7f6f2 }
  return templeTones[Math.floor(seed * 83) % templeTones.length]
}

function holyCross(kit, t, out, y, high, tone) {
  kit.block(t, out, y, high * 0.1, high, high * 0.1, tone)
  kit.block(t, out, y + high * 0.62, high * 0.58, high * 0.1, high * 0.1, tone)
}

export function stainedWindows(batches, wall, { h, look }) {
  const kit = mason(batches, wall)
  const count = Math.floor(wall.width / 4.4)
  const spring = Math.min(4.6, h * 0.62)
  for (let i = 0; i < count; i++) {
    const t = (i - (count - 1) / 2) * (wall.width / count)
    kit.arch(t, { wide: 1.15, spring, base: 1.7, out: 0.05, trim: look.trim, fill: [0x2f4a63, 0x3b3560, 0x274d57][i % 3], border: 0.16 })
    kit.block(t, 0.09, 1.7, 0.05, spring - 1.2, 0.04, 0x1f2326, batches.detail)
    if (count > 1 && i) kit.block(t - wall.width / count / 2, 0.16, 0, 0.5, h * 0.86, 0.32, look.trim)
  }
}

function belfry(kit, t, side, h, rise, look, crown) {
  const out = -side / 2 + 0.12
  kit.block(t, out, 0, side, h + rise, side, look.tone)
  kit.block(t, out, h + rise, side + 0.35, 0.25, side + 0.35, look.trim)
  kit.block(t, out, h + 0.4, side + 0.2, 0.2, side + 0.2, look.trim)
  const opening = Math.min(1.1, side * 0.42)
  for (const turn of [0, 1]) {
    kit.block(t, out, h + 1, turn ? side + 0.06 : opening, rise - 1.9, turn ? opening : side + 0.06, 0x24201d)
  }
  kit.pyramid(t, out, h + rise + 0.25, side + 0.2, crown, 0x8c4732)
  holyCross(kit, t, out, h + rise + crown + 0.15, 1.3, 0x3a342c)
}

function dome(kit, t, out, y, radius, tone, onion = false) {
  const profile = onion
    ? [[0.72, 0], [1, 0.4], [0.94, 0.8], [0.55, 1.3], [0.16, 1.75], [0.02, 2.1]]
    : [[1, 0], [0.94, 0.35], [0.77, 0.64], [0.5, 0.87], [0.02, 1]]
  kit.turned(t, out, y, profile.map(([r, v]) => [r * radius, v * radius]), tone)
}

export function templeFront(batches, wall, { civic: [name], look, edge, h, signs }) {
  const kit = mason(batches, wall)
  const scene = { batches, wall, kit, w: wall.width, name, look, edge, h, signs }
  const faith = faithOf(name)
  const { w } = scene
  const wide = Math.min(w, 15)
  const peak = Math.min(5.5, wide * 0.36)
  kit.arch(0, { wide: 2.3, spring: doorHigh + 0.2, out: 0.07, trim: look.trim, fill: wood, border: 0.4 })
  kit.block(0, 0.12, 0.16, 0.05, 3.1, 0.05, 0x2b1c13)
  kit.block(0, 0.7, 0, 4, 0.16, 1.2, 0xc6c1b5)
  if (faith === 'spire') {
    belfry(kit, 0, Math.min(3.4, w * 0.4), h, 7, { ...look, trim: 0xf7f6f2 }, 0.2)
    kit.pyramid(0, -1.6, h + 7.2, 2.8, 11, 0xeceae4)
    kit.block(0, -1.6, h + 18, 0.22, 1.5, 0.22, gold)
  } else if (faith === 'mosque') {
    dome(kit, 0, -Math.min(5, w / 2), h, Math.min(4.6, w * 0.32), 0x3d8f8a)
    kit.turned(w / 2 - 1.1, -1.2, 0, [[0.95, 0], [0.85, h + 6], [1.3, h + 6.2], [1.3, h + 7], [0.7, h + 7.1], [0.65, h + 9.4], [0.02, h + 11]], look.trim)
  } else if (faith === 'orthodox') {
    for (const t of [-w / 3, 0, w / 3]) {
      kit.turned(t, -2, h, [[t ? 0.85 : 1.25, 0], [t ? 0.85 : 1.25, t ? 1.8 : 3]], look.tone)
      dome(kit, t, -2, h + (t ? 1.8 : 3), t ? 1.1 : 1.7, t ? 0x2f6f9a : gold, true)
      holyCross(kit, t, -2, h + (t ? 4 : 6.4), 1.2, gold)
    }
  } else if (faith !== 'synagogue') {
    kit.extrude([[-wide / 2, h - 0.1], [wide / 2, h - 0.1], [0, h + peak]], -0.5, 0.06, look.tone)
    for (const side of [-1, 1])
      kit.extrude([[(side * wide) / 2 + side * 0.25, h - 0.15], [(side * wide) / 2 + side * 0.25, h + 0.2], [0, h + peak + 0.35], [0, h + peak]], -0.6, 0.2, look.trim)
    holyCross(kit, 0, -0.2, h + peak + 0.3, 1.6, 0x3a342c)
    if (w > 9 && faith === 'parish') belfry(kit, w / 2 - 1.65, 3.3, h, 5.4, look, 2.6)
  }
  const rose = Math.min(1.35, wide * 0.11)
  const middle = Math.max(4.9, h - rose * 0.6)
  if (faith !== 'mosque' && faith !== 'spire') {
    kit.round(0, middle, rose + 0.24, 0.1, look.trim)
    kit.round(0, middle, rose, 0.12, 0x33476e)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      kit.round(Math.cos(a) * rose * 0.62, middle + Math.sin(a) * rose * 0.62, rose * 0.2, 0.14, [0xb4573e, 0xc99a3c, 0x4f8a86][i % 3], 8)
    }
  }
  if (!name) return
  const lone = Math.min(w / 2 - 0.4, 3.6)
  kit.block(-Math.min(w / 2 - 1.2, 2.9), 0.08, 1.3, 1.5, 0.9, 0.06, stone)
  letters(scene, name, { y: 3.72, out: 0.13, high: 0.36, font: serif, limit: lone, ink: look.brick ? 0xf2ead9 : 0x3a342c })
}
