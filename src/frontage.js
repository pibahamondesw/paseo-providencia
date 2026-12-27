import { point } from './rules.js'
import { alloy, doorColors, doorHigh, doorLook } from './doors.js'
import { flatQuad } from './greenery.js'
import { pavement } from './terrain.js'
import { blankOf, pickCell } from './facades.js'
export { storefrontStyle } from './brands.js'
import { interiors, showInterior, showTrade, trades } from './vitrines.js'

const silverFrame = 0xc4c8ca,
  concrete = 0xc8c2b6

function facing(batches, wall) {
  const { solid, detail } = batches
  const block = (t, out, y, w, h, d, color, batch = solid) => {
    const p = point(wall, out, t)
    batch.block(p.x, y, p.z, w, h, d, color, wall.yaw)
  }
  return {
    block,
    trim: (t, out, y, w, h, d, color) => block(t, out, y, w, h, d, color, detail),
    panel(batch, from, to, y, top, out, color) {
      const at = (t, height) => {
        const p = point(wall, out, t)
        return [p.x, height, p.z]
      }
      batch.face(at(to, y), at(from, y), at(from, top), at(to, top), color)
    },
  }
}

export function drawEntrance(batches, door) {
  const { solid, windows, lights } = batches
  const wall = { ...door, yaw: Math.atan2(door.dx, -door.dz) }
  const { block, panel } = facing(batches, wall)
  const look = doorLook(door)
  const grand = look.cell === 'lobby'
  const half = grand ? 1.32 : 0.5
  const out = look.out,
    sill = pavement + 0.01,
    top = sill + doorHigh
  const frame = grand ? alloy : 0xe9e4d8
  if (door.edge > 3.6) flatQuad(solid, wall, 0.05, door.edge - 3.2, 0, half * 2 + 0.5, 0.1, 0xb9b2a5)
  panel(windows, -half, half, sill, top, out, grand ? 0xffffff : look.tone)
  pickCell(windows, look.cell, Math.floor(door.seed * 50))
  for (const side of [-1, 1]) block(side * (half + 0.07), out / 2 + 0.03, 0, 0.14, top + 0.14, out + 0.1, frame)
  block(0, out / 2 + 0.03, top, half * 2 + 0.28, 0.14, out + 0.1, frame)
  block(0, out + 0.22, 0, half * 2 + 0.5, pavement + 0.005, 0.62, 0xa8a297)
  if (grand) {
    block(0, 0.95, 2.72, half * 2 + 1.5, 0.2, 1.9, concrete)
    block(0, 0.9, 2.69, 0.9, 0.04, 0.3, 0xfff1cf, lights)
    for (const side of [-1, 1]) block(side * (half + 0.5), out + 0.45, 0, 0.7, 0.5, 0.42, 0x77736b)
  } else {
    block(0, 0.42, 2.66, half * 2 + 0.7, 0.09, 0.8, door.seed < 0.5 ? concrete : 0x8a5139)
    block(half + 0.32, 0.12, 1.95, 0.12, 0.24, 0.14, 0xffe3a6, lights)
  }
}

const isFree = (kind) => kind === 'window'

export function groundBays(count, { door = null, garage = false, side = 1 } = {}) {
  const bays = Array(count).fill('window')
  if (door !== null) bays[door] = 'door'
  if (!garage) return bays
  const at = door === null ? (side > 0 ? count - 1 : 0) : door + side
  if (isFree(bays[at])) bays[at] = 'garage'
  return bays
}

export function groundFloor(batches, wall, { style, tone, storey, bays, shift, shownBy, seed }) {
  const { windows, glass } = batches
  const { block, trim, panel } = facing(batches, wall)
  const wide = wall.width / bays.length
  const plinth = 0.45 + (seed % 1) * 0.2,
    plinthTone = [0x5f5b55, 0x77706a, 0x4a4b4d, 0x8a8075][Math.floor(seed * 7) % 4]
  bays.forEach((kind, i) => {
    const from = -wall.width / 2 + i * wide,
      to = from + wide,
      middle = (from + to) / 2
    if (kind === 'window') shownBy(style === 'glass' ? glass : windows, from, to, i)
    else {
      panel(windows, from, to, 0, storey, 0, tone)
      pickCell(windows, blankOf(style), shift + i)
    }
    if (kind === 'garage') {
      const half = Math.min(1.25, wide / 2 - 0.2)
      panel(windows, middle - half, middle + half, 0.06, 2.3, 0.05, doorColors[Math.floor(seed * 13) % doorColors.length])
      pickCell(windows, seed % 0.2 < 0.1 ? 'garage' : 'planks', shift + i)
      for (const side of [-1, 1]) trim(middle + side * (half + 0.06), 0.05, 0, 0.12, 2.42, 0.14, 0xe9e4d8)
      trim(middle, 0.05, 2.3, half * 2, 0.12, 0.14, 0xe9e4d8)
    }
    if (kind === 'window' && style !== 'glass') block(middle, 0.045, 0, wide, plinth, 0.09, plinthTone)
  })
  if (style !== 'plaster' && style !== 'brick') return
  for (let i = 1; i < bays.length; i++) {
    if (!isFree(bays[i]) || !isFree(bays[i - 1]) || (seed * 91 + i * 0.37) % 1 > 0.22) continue
    trim(-wall.width / 2 + i * wide, 0.13, 0.75, 0.42, 0.5, 0.2, 0xaba79d)
  }
}

export function airConditioner({ detail }, wall, { floors, floorAt, bays }, random) {
  const wide = wall.width / bays
  for (let floor = 1; floor < floors; floor++) {
    if (random() > 0.22) continue
    const t = -wall.width / 2 + (Math.floor(random() * bays) + 0.5) * wide
    const y = floorAt(floor) + 0.06
    const p = point(wall, 0.2, t)
    detail.block(p.x, y, p.z, 0.8, 0.55, 0.34, 0xdcdcd4, wall.yaw)
    const grille = point(wall, 0.38, t)
    detail.block(grille.x, y + 0.08, grille.z, 0.42, 0.38, 0.03, 0x596064, wall.yaw)
  }
}

function vitrine(batches, wall, { from, to, low, high, out, room, frame = alloy, transom = true, base = 0x2f3032, slice }) {
  const { trim, block, panel } = facing(batches, wall)
  const middle = (from + to) / 2,
    wide = to - from
  panel(batches.interiors, from, to, low, high, out + 0.012, 0xffffff)
  showInterior(batches.interiors, room, slice)
  if (base !== null) block(middle, out / 2 + 0.03, 0.02, wide, low - 0.02, out + 0.06, base)
  const bar = (t, y, w, h) => trim(t, out + 0.02, y, w, h, 0.07, frame)
  bar(middle, low, wide, 0.06)
  bar(middle, high - 0.06, wide, 0.06)
  const panes = Math.max(1, Math.round(wide / 1.7))
  for (let i = 0; i <= panes; i++) bar(from + 0.025 + ((wide - 0.05) * i) / panes, low, 0.05, high - low)
  if (transom) bar(middle, high - 0.5, wide, 0.04)
}

export function glassDoor(batches, wall, { room, out, half = 0.95, top = 2.62, frame = alloy }) {
  const { trim, panel } = facing(batches, wall)
  panel(batches.interiors, -half, half, pavement, top, out, 0xf4f1ea)
  showInterior(batches.interiors, room, [0.25, 0.75])
  const bar = (t, y, w, h) => trim(t, out + 0.02, y, w, h, 0.07, frame)
  for (const t of [-half + 0.03, -0.53, 0.53, half - 0.03]) bar(t, pavement, 0.06, top - pavement)
  for (const y of [pavement, pavement + doorHigh, top - 0.06]) bar(0, y, half * 2, 0.06)
  trim(0.4, out + 0.09, 1.0, 0.035, 0.65, 0.04, 0xd5d8da)
}

function awning(batches, wall, { from, to, y, out, reach, tone }) {
  const { solid } = batches
  const at = (t, distance, height) => {
    const p = point(wall, distance, t)
    return [p.x, height, p.z]
  }
  solid.face(at(from, reach, y - 0.42), at(to, reach, y - 0.42), at(to, out, y), at(from, out, y), tone)
  solid.face(at(from, reach, y - 0.6), at(to, reach, y - 0.6), at(to, reach, y - 0.42), at(from, reach, y - 0.42), tone)
}

export function allotUnits(tenants, width) {
  const units = Math.max(1, Math.round(width / 5.2), Math.min(tenants.length, Math.floor(width / 3.4)))
  const lots = Array(units).fill(null)
  const queue = [...tenants].sort((a, b) => a.t - b.t).slice(0, units)
  let next = 0
  queue.forEach((tenant, i) => {
    const wanted = Math.floor(((tenant.t + width / 2) / width) * units)
    next = Math.max(next, Math.min(units - queue.length + i, wanted))
    lots[next++] = tenant.sign
  })
  return lots
}

const awningTones = [0x7c2f2a, 0x2f4a3d, 0xd9cdb4, 0x2a3f55]

function rentedUnit(batches, wall, { from, to, wide }, sign) {
  const { block } = facing(batches, wall)
  const [accent] = sign.colors
  const middle = (from + to) / 2,
    room = roomOf(sign)
  const doorWide = Math.min(1.1, (to - from) * 0.32),
    doorSide = sign.seed < 0.5
  const split = doorSide ? from + doorWide : to - doorWide
  const frame = sign.seed % 0.1 < 0.05 ? alloy : silverFrame
  vitrine(batches, wall, { from: doorSide ? split : from, to: doorSide ? to : split, low: 0.32, high: 2.62, out: 0.08, room, frame })
  vitrine(batches, wall, { from: doorSide ? from : split, to: doorSide ? split : to, low: pavement, high: 2.62, out: 0.06, room, frame, base: null, slice: [0.35, 0.6] })
  block(doorSide ? split - 0.16 : split + 0.16, 0.16, 1, 0.035, 0.6, 0.05, 0xd5d8da)
  block(middle, 0.13, 2.62, wide - 0.02, 0.8, 0.26, accent)
  batches.signs.add(sign, wall, { t: middle, y: 2.66, half: Math.min(3.9, (to - from) / 2 + 0.1), high: 0.72, out: 0.27 })
  if (sign.kind <= 2 && sign.seed % 0.2 < 0.11) awning(batches, wall, { from, to, y: 2.62, out: 0.26, reach: 1.15, tone: accent })
  if (sign.kind === 3)
    for (const [w, h] of [
      [0.62, 0.2],
      [0.2, 0.62],
    ])
      block(from + 0.35, 0.5, 3.75 - h / 2, 0.1, h, w, 0x14bf58, batches.lights)
}

function anonymousUnit(batches, wall, { from, to, wide }, { random, trade, pierTone }) {
  const { windows, interiors: atlas } = batches
  const { block, panel } = facing(batches, wall)
  const middle = (from + to) / 2,
    use = random()
  const [, tone, , room] = trades[trade]
  const trading = use < 0.3
  if (use > 0.78) {
    panel(windows, from, to, 0.05, 2.62, 0.08, 0xc9ccca)
    pickCell(windows, random() < 0.4 ? 'tagged' : 'shutter', trade)
  } else vitrine(batches, wall, { from, to, low: 0.32, high: 2.62, out: 0.08, room: trading ? room : ['deco', 'cafe', 'boutique', 'salon', 'restaurant', 'gym'][Math.floor(use * 100) % 6], frame: random() < 0.5 ? alloy : silverFrame })
  block(middle, 0.13, 2.62, wide - 0.02, 0.62, 0.26, trading ? Number('0x' + tone.slice(1)) : pierTone)
  if (!trading) return
  const half = Math.min(1.7, (to - from) / 2 - 0.1)
  panel(atlas, middle - half, middle + half, 2.73, 2.73 + half / 4, 0.27, 0xffffff)
  showTrade(atlas, trade)
  if (random() < 0.3) awning(batches, wall, { from, to, y: 2.62, out: 0.26, reach: 1.05, tone: awningTones[Math.floor(random() * 4)] })
}

export function shopWindows(batches, wall, random, tenants = [], plain = null) {
  const { trim } = facing(batches, wall)
  const lots = allotUnits(tenants, wall.width)
  const wide = wall.width / lots.length
  const pierTone = [0xa9a49a, 0x55565a, 0xc9c2b4, 0x77675b][Math.floor(random() * 4)]
  const first = Math.floor(random() * trades.length)
  lots.forEach((sign, i) => {
    const from = -wall.width / 2 + i * wide + 0.2,
      span = { from, to: from + wide - 0.4, wide }
    if (sign) rentedUnit(batches, wall, span, sign)
    else if (plain) plain(from - 0.2, from + wide - 0.2, i)
    else anonymousUnit(batches, wall, span, { random, trade: (first + i * 3) % trades.length, pierTone })
  })
  for (let i = 0; i <= lots.length; i++) {
    if (plain && !lots[i] && !lots[i - 1]) continue
    const t = Math.max(-wall.width / 2 + 0.2, Math.min(wall.width / 2 - 0.2, -wall.width / 2 + i * wide))
    trim(t, 0.1, 0, 0.4, 2.62, 0.2, pierTone)
  }
}

const rooms = [
  [/casta|panader|pasteler|empanad|amasander|reposter|donut|dunkin|krispy/i, 'bakery'],
  [/mcdonald|burger|kfc|carl|wendy|hamburg|domin[oó]|pizza|subway|papa john|sandwich/i, 'burgers'],
  [/helad|caf[eé]|coffee|starbucks|juan valdez|t[eé]\b/i, 'cafe'],
  [/peluq|barber|sal[oó]n|u[ñn]as|nails|est[eé]tica|spa\b|belleza|depil/i, 'salon'],
  [/[oó]ptic|lentes|gmo|rotter|visi[oó]n/i, 'optics'],
  [/lavander|lavaseco|tintorer|wash|5 ?[aà] ?sec/i, 'laundry'],
  [/ferreter|pintur|sherwin|sodimac|construmart|repuest|llaves|cerrajer/i, 'hardware'],
  [/librer|libros|book|feria chilena|ant[aá]rtica|papeler|disquer|m[uú]sica|copias|print/i, 'books'],
  [/gimnasio|gym|fit|pilates|yoga|crossfit/i, 'gym'],
  [/market|almac|botill|super|unimarc|isabel|oxxo|abarrot|jumbo|l[ií]der|verduler|fruter|carnicer|tottus/i, 'market'],
]
export const roomOf = ({ kind, seed = 0, name = '' }) => {
  const known = kind === 3 || kind === 4 ? null : rooms.find(([pattern]) => pattern.test(name))?.[1]
  return known ?? (kind === 5 || kind > 5 ? ['boutique', 'deco'][Math.floor(seed * 20) % 2] : interiors[kind])
}

function drawHouseShop(batches, wall, sign, width) {
  const { block, trim } = facing(batches, wall)
  const [accent] = sign.colors
  const surround = [0x26282a, 0x2b4a6f, 0x3a2a20, 0xf1ede3][Math.floor(sign.seed * 23) % 4]
  const room = roomOf(sign)
  glassDoor(batches, wall, { room, out: 0.14, half: 0.62, top: 2.75, frame: surround })
  for (const side of [-1, 1]) block(side * 0.74, 0.12, 0, 0.24, 2.95, 0.24, surround)
  block(0, 0.12, 2.75, 1.72, 0.22, 0.24, surround)
  const space = width / 2 - 1.05
  const count = Math.max(1, Math.min(2, Math.floor(space / 2.5)))
  const wide = Math.min(1.9, space / count - 0.65)
  if (wide > 0.7)
    for (const side of [-1, 1])
      for (let i = 0; i < count; i++) {
        const middle = side * (1.05 + (space * (i + 0.5)) / count)
        vitrine(batches, wall, { from: middle - wide / 2, to: middle + wide / 2, low: 0.72, high: 2.6, out: 0.1, room, frame: surround, transom: false, base: null, slice: [0.1, 0.8] })
        for (const end of [-1, 1]) block(middle + end * (wide / 2 + 0.09), 0.1, 0.6, 0.18, 2.14, 0.2, surround)
        block(middle, 0.1, 2.6, wide, 0.17, 0.2, surround)
        block(middle, 0.14, 0.56, wide + 0.5, 0.16, 0.28, surround)
      }
  for (const side of [-1, 1]) trim(side * 1.3, 0.3, 2.95, 0.05, 0.5, 0.5, accent)
  const board = Math.min(2.3, width / 2 - 0.3)
  block(0, 0.12, 3.02, board * 2, 0.56, 0.2, accent)
  return { half: board - 0.08, y: 3.04, out: 0.235 }
}

function drawGallery(batches, wall, sign, width) {
  const { block, trim } = facing(batches, wall)
  const [accent] = sign.colors
  const half = width / 2
  const room = roomOf(sign)
  const frame = sign.kind === 3 || sign.kind === 5 ? silverFrame : alloy
  glassDoor(batches, wall, { room, out: 0.14, frame })
  for (const side of [-1, 1]) {
    const space = half - 0.3 - 0.95
    const count = Math.max(1, Math.round(space / 3.2))
    for (let i = 0; i < count && space > 0.6; i++) {
      const near = 0.95 + (space * i) / count,
        far = 0.95 + (space * (i + 1)) / count
      vitrine(batches, wall, { from: Math.min(side * near, side * far), to: Math.max(side * near, side * far), low: 0.3, high: 2.62, out: 0.14, room, frame })
    }
    block(side * (half - 0.15), 0.13, 0, 0.3, 2.62, 0.26, 0x6a6660)
  }
  block(0, 0.17, 2.62, width, 0.66, 0.34, accent)
  trim(0, 0.17, 3.28, width, 0.05, 0.4, 0xb9bcbd)
  if (sign.kind <= 2 && sign.seed > 0.45) awning(batches, wall, { from: -half + 0.3, to: half - 0.3, y: 2.62, out: 0.34, reach: 1.25, tone: accent })
  if (sign.kind === 3)
    for (const [w, h] of [
      [0.62, 0.2],
      [0.2, 0.62],
    ])
      block(half - 0.45, 0.44, 2.95 - h / 2, w, h, 0.1, 0x14bf58, batches.lights)
  return { half: Math.min(half - 0.14, 3.9), y: 2.69, out: 0.352 }
}

export function publicEntrance(batches, door, sign) {
  const { solid, detail, lights } = batches
  const {
    kind,
    colors: [accent, ink],
  } = sign
  const school = kind === 6,
    hospital = kind === 7,
    bank = kind === 4
  const width = Math.min(door.wide - 0.12, hospital ? 14 : 11)
  const half = width / 2,
    jamb = Math.min(half * 0.53, hospital ? 1.64 : 1.04)
  const yaw = Math.atan2(door.dx, -door.dz)
  if (door.edge > 3.6) flatQuad(solid, door, 0.04, door.edge - 3.2, 0, jamb * 2 + 0.6, 0.1, 0xb9b2a5)
  if (!school && !hospital && !bank) {
    const wall = { ...door, yaw }
    const draw = isHouseShop(door, sign) ? drawHouseShop : drawGallery
    return { width, ...draw(batches, wall, sign, width) }
  }
  const block = (o, out, y, w, h, d, color, batch = solid) => {
    const p = point(door, out, o)
    batch.block(p.x, y, p.z, w, h, d, color, yaw)
  }
  const pale = 0xeeeae0,
    steel = 0x465862
  const depth = Math.min(hospital ? 1.9 : 0.58, door.edge - 0.36)
  block(0, 0.08, 0, width, 3.25, 0.18, school ? 0xa85d43 : pale)
  for (const side of [-1, 1]) {
    const bay = half - jamb - 0.18
    const center = side * (jamb + bay / 2)
    block(center, 0.19, 0.37, bay, 2.14, 0.08, school ? 0x594e45 : 0x426478)
    const n = Math.ceil(bay / (school ? 0.22 : 1.38))
    for (let i = 1; i < n; i++)
      block(side * (jamb + (i * bay) / n), 0.26, 0.35, 0.055, 2.19, 0.085, school ? steel : pale, detail)
    block(center, 0.26, 1.96, bay, 0.065, 0.09, school ? steel : pale)
    block(side * (half - 0.1), 0.23, 0, 0.19, 2.7, 0.26, school ? 0xdeb28d : steel)
    if (hospital) block(side * (half - 0.26), depth - 0.13, 0, 0.2, 2.68, 0.2, pale)
  }
  block(0, 0.39, 0, 2 * jamb + 0.22, 2.64, 0.22, steel)
  block(0, 0.52, 0, 2 * jamb + 0.35, 0.16, 0.37, 0xb9b6a8)
  for (const side of [-1, 1]) {
    block((side * jamb) / 2, 0.51, 0.18, jamb - 0.055, 2.32, 0.04, school ? 0x345270 : 0x789da9)
    block((side * jamb) / 2, 0.54, 1.17, jamb - 0.055, 0.11, 0.035, school ? ink : accent)
    block(side * 0.13, 0.59, 0.91, 0.035, 0.58, 0.08, pale, detail)
  }
  block(0, depth / 2, 2.62, width, 0.12, depth, pale)
  block(0, depth, 2.69, width, 0.58, 0.12, accent)
  block(0, depth / 2, 2.57, jamb, 0.05, 0.12, 0xfff4d2, lights)
  if (school) {
    block(0, 0.61, 2.45, 2 * jamb + 0.25, 0.14, 0.18, 0xe5be7a)
    for (let i = -4; i <= 4; i++) block((i * jamb) / 5, 0.55, 1.4, 0.035, 1, 0.04, steel, detail)
  } else if (hospital) {
    const o = half - 0.45
    block(o, 0.47, 1.78, 0.82, 0.8, 0.15, pale)
    for (const [w, h] of [
      [0.64, 0.22],
      [0.22, 0.64],
    ])
      block(o, 0.57, 2.18 - h / 2, w, h, 0.08, 0x238bbf, lights)
  } else if (half - jamb > 1) {
    const o = half - 0.64
    block(o, 0.43, 0, 0.94, 2.1, 0.52, accent)
    block(o, 0.71, 0.76, 0.78, 1.06, 0.08, steel)
    block(o, 0.76, 1.27, 0.52, 0.37, 0.04, 0x9adaf2, lights)
    block(o, 0.82, 1.03, 0.54, 0.065, 0.21, pale, detail)
    block(o, 0.76, 0.85, 0.37, 0.05, 0.045, 0x191c20, detail)
  }
  return { width, half: Math.min(half - 0.14, 3.9), y: 2.72, out: depth + 0.075 }
}

export const isHouseShop = ({ building }, { kind }) => kind !== 3 && kind !== 4 && kind < 6 && !!building && building.height <= 7
