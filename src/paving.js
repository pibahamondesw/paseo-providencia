import { pavement } from './terrain.js'
import { districtAt } from './character.js'

export const asphaltTone = 0x5a5b5e
const concreteTone = 0x9a968c
const fraction = (value) => value - Math.floor(value)
export const cobbleMark = 64

export function isConcrete({ lanes, name }) {
  if (lanes > 2 || !name) return false
  let sum = 0
  for (const letter of name) sum = (sum * 31 + letter.charCodeAt(0)) % 9973
  return fraction(sum * 0.6180339) < 0.42
}

export const monttBlock = ({ name, z, v }) => name === 'Av. Manuel Montt' && Math.min(z, v) >= 988 && Math.max(z, v) <= 1167

export const isCobbled = (s) =>
  monttBlock(s) || (/Pedro de Valdivia$/.test(s.name) && districtAt({ x: (s.x + s.u) / 2, z: (s.z + s.v) / 2 }) === 'pedroDeValdivia')

export const roadTone = (s) => (isConcrete(s) && !isCobbled(s) ? concreteTone : asphaltTone)

export function paveRoad(asphalt, s, wear) {
  const { length, width, laneWidth } = s
  const cobbled = isCobbled(s)
  const concrete = isConcrete(s) && !cobbled
  const lanes = (2 * width) / laneWidth
  for (let i = 0; i < length; i += 9) {
    const start = i - 0.01,
      end = Math.min(length, i + 9) + 0.01
    asphalt.strip(s, start, end, 0, 2 * width, concrete ? -0.006 : 0, roadTone(s))
    const [from, to] = concrete ? [start / 4.2, end / 4.2] : cobbled ? [s.start + start, s.start + end] : [wear(start), wear(end)]
    const base = cobbled ? cobbleMark : 0
    asphalt.uv.splice(-8, 8, from, base + lanes, to, base + lanes, to, base, from, base)
  }
}

function flatPiece(asphalt, s, t, long, offset, wide, y, tone) {
  asphalt.strip(s, t, t + long, offset, wide, y, tone)
  asphalt.uv.splice(-8, 8, 0, 0, 0, 0, 0, 0, 0, 0)
}

const mended = { asphalt: [0x515255, 0x626366, 0x4b4c4f], concrete: [0x8f8b82, 0xa29e94, 0x5f6062] }
const sealant = 0x35363a

function resurfaced(asphalt, s, { t, long, offset, wide, tone }) {
  flatPiece(asphalt, s, t - 0.04, long + 0.08, offset, wide + 0.08, 0.011, sealant)
  flatPiece(asphalt, s, t, long, offset, wide, 0.02, tone)
}

function repairAt({ width, laneWidth, lanes }, tone, random) {
  const lane = (Math.floor(random() * lanes) + 0.5) * laneWidth - width
  if (random() < 0.55) return { long: 0.65 + random() * 0.35, offset: 0, wide: 2 * width - 0.6, tone }
  return { long: 6 + random() * 16, offset: lane, wide: 0.7 + random() * 0.4, tone }
}

function repairs(asphalt, s, clear, random) {
  const tones = mended[isConcrete(s) ? 'concrete' : 'asphalt']
  for (let t = random() * 220; t < s.length; t += 140 + random() * 200) {
    const repair = { t, ...repairAt(s, tones[Math.floor(random() * tones.length)], random) }
    if (clear(t, repair.offset) && clear(t + repair.long, repair.offset)) resurfaced(asphalt, s, repair)
  }
}

function manhole(batch, x, z) {
  batch.disk(x, z, 0.4, 0.012, 0x5b5a57)
  batch.disk(x, z, 0.31, 0.02, 0x3b3a38)
  batch.disk(x, z, 0.24, 0.028, 0x474542)
}

const sewerSpacing = 90
export function manholesAlong({ start = 0, length, lanes, laneWidth }) {
  const offset = lanes % 2 ? 0 : laneWidth / 2
  const spots = []
  for (let at = Math.ceil(start / sewerSpacing) * sewerSpacing; at < start + length; at += sewerSpacing) spots.push({ t: at - start, offset })
  return spots
}

export function wearRoad({ asphalt, detail }, s, cross, random) {
  const clear = (t, o) => t > 5 && t < s.length - 5 && cross(t, o) > 4 && !s.marks.some((mark) => Math.abs(mark.t - t) < 4)
  repairs(asphalt, s, clear, random)
  for (const { t, offset } of manholesAlong(s))
    if (clear(t, offset)) manhole(detail, s.x + s.dx * t - s.dz * offset, s.z + s.dz * t + s.dx * offset)
}

export function stormDrain(detail, s, t, side) {
  const offset = side * (s.width - 0.3)
  detail.strip(s, t, t + 0.95, offset, 0.42, 0.01, 0x57534c)
  for (let i = 0; i < 7; i++) detail.strip(s, t + 0.06 + i * 0.125, t + 0.13 + i * 0.125, offset, 0.34, 0.014, 0x121212)
}

const cableHeights = [6.55, 6.2, 5.75, 5.6]
export function overheadCables(detail, s, posts) {
  if (s.lanes > 2) return
  for (const side of [-1, 1]) {
    const line = posts.filter((post) => post.side === side)
    for (let i = 1; i < line.length; i++) hangCables(detail, line[i - 1], line[i])
  }
}

function hangCables(detail, a, b) {
  const spans = 6
  cableHeights.forEach((height, k) => {
    const sag = 0.45 + k * 0.13
    const at = (i, drop) => {
      const t = i / spans
      return [a.x + (b.x - a.x) * t, height + pavement - sag * 4 * t * (1 - t) - drop, a.z + (b.z - a.z) * t]
    }
    const thick = k === 2 ? 0.06 : 0.026
    for (let i = 0; i < spans; i++) detail.face(at(i, thick), at(i + 1, thick), at(i + 1, 0), at(i, 0), 0x1b1c1e)
  })
}
