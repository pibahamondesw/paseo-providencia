import { applique, decalFinish, sheetTexture } from './applique.js'
import * as T from 'three'
import { roundedHull } from './hull.js'

const red = { color: 0xc8202b, shine: 0.16 },
  white = { color: 0xeceeed, shine: 0.14 },
  black = { color: 0x101317, shine: 0.22 },
  matt = { color: 0x1b1d20, shine: 0.05 },
  glass = { color: 0x121b22, shine: 0.42 },
  chrome = { color: 0xc3c9ce, shine: 0.5 },
  grey = { color: 0x767c82, shine: 0.1 }
const lens = { head: 2, tail: 3, right: 4, left: 5, running: 6 }

const single = (skirt, sill) => [
  [0.3, 0.03, matt, matt, matt],
  [0.38, 0, skirt, skirt, skirt],
  [0.62, 0, skirt, red, red],
  [0.84, 0, red, red, red],
  [sill, 0, sill > 1.1 ? red : glass, glass, red],
  [1.16, 0, glass, glass, red],
  [1.52, 0.004, glass, glass, glass],
  [2.42, 0.03, black, black, glass],
  [2.56, 0.04, red, black, black],
  [2.82, 0.07, red, red, red],
  [2.95, 0.16, red, red, red],
  [3.02, 0.3],
]
export const busKinds = {
  yutong: { name: 'Yutong E12', levels: single(white, 1.12), roof: red, height: 3.02, pods: [[-1.4, 2.6, 1.9, 0.28], [2.4, 3.4, 1.9, 0.3]], podTone: red },
  byd: { name: 'BYD K9', levels: single(matt, 1.02), roof: white, height: 3.02, pods: [[-3.1, 1.6, 1.7, 0.22], [1.2, 4.6, 1.95, 0.34]], podTone: white },
  doble: {
    name: 'BYD B12',
    levels: [
      [0.3, 0.03, matt, matt, matt],
      [0.38, 0, white, white, white],
      [0.62, 0, white, red, white],
      [0.86, 0, red, red, red],
      [1.04, 0, red, glass, red],
      [1.16, 0, glass, glass, red],
      [2.08, 0.01, red, glass, red],
      [2.3, 0.012, red, black, red],
      [2.62, 0.016, glass, glass, glass],
      [3.5, 0.05, red, red, red],
      [3.78, 0.09, red, red, red],
      [3.95, 0.2, red, red, red],
      [4.02, 0.34],
    ],
    roof: red,
    height: 4.02,
    pods: [[1.8, 3.6, 1.5, 0.12]],
    podTone: grey,
  },
}
const depot = ['yutong', 'byd', 'yutong', 'doble', 'byd', 'yutong']
export const busKindOf = ({ seed = 0 }) => depot[Math.floor(Math.abs(seed)) % depot.length]
export const routes = ['406 CANTAGALLO', '407 PLAZA EGAÑA', '412 LA REINA', '418 PLAZA ITALIA', '421 LAS CONDES', '426 LA DEHESA', '430 PUDAHUEL', '435 EST. CENTRAL']
export const routeOf = ({ seed = 0 }) => Math.floor(Math.abs(seed) * 3.1) % routes.length

export const busFrame = { front: -5.5, half: 1.25, wheel: 0.49, axles: [-2.78, 2.92], doors: [-4.14, 1.17] }
const leanFront = (y) => 0.1 * Math.max(0, y - 1) ** 1.2 + 0.03 * Math.max(0, 0.7 - y)
const leanRear = (y) => 0.02 * Math.max(0, y - 1)

function undercarriage(s) {
  const { front, half, wheel, axles } = busFrame
  s.box(0, 0.42, 0, 2.1, 0.3, 10.2, matt)
  for (const side of [-1, 1])
    for (const z of axles) {
      s.disc(side * (half + 0.006), 0.53, z, 0.61, side, { color: 0x08090a, shine: 0 }, 24)
      s.wheel(side * (half - 0.11), wheel, z, wheel, 0.3, side, z < 0, { count: 10, width: 0.2, gap: 0, tone: 0xa9afb5, rubber: 0x141518 })
    }
  s.box(0, 0.34, front + 0.08, 1.9, 0.1, 0.1, matt)
}

function lights(s, height) {
  const { front } = busFrame
  for (const side of [-1, 1]) {
    s.box(side * 0.88, 0.74, front + 0.05, 0.44, 0.15, 0.07, black)
    for (const x of [0.78, 0.94]) s.box(side * x, 0.735, front + 0.02, 0.115, 0.095, 0.06, { color: 0xf5f3ea, paint: lens.head, shine: 0.6 })
    s.box(side * 0.88, 0.825, front + 0.02, 0.42, 0.02, 0.06, { color: 0xf5f8fb, paint: lens.running, shine: 0.5 })
    s.box(side * 1.07, 0.72, front + 0.13, 0.07, 0.11, 0.1, { color: 0xd98b3a, paint: side > 0 ? lens.right : lens.left, shine: 0.5 })
    s.box(side * 1.03, 1.02, -front - 0.05, 0.13, 0.42, 0.1, { color: 0x9c1420, paint: lens.tail, shine: 0.5 })
    s.box(side * 1.03, 1.33, -front - 0.05, 0.13, 0.13, 0.1, { color: 0xc77a35, paint: side > 0 ? lens.right : lens.left, shine: 0.5 })
    s.box(side * 0.85, height - 0.36, -front - 0.07, 0.16, 0.06, 0.06, { color: 0x9c1420, paint: lens.tail, shine: 0.4 })
  }
}

function mirrorsAndTrim(s, { height }) {
  const { front, half, doors } = busFrame
  for (const side of [-1, 1]) {
    s.box(side * (half + 0.04), 2.5, front + 0.02, 0.34, 0.05, 0.07, black, 0)
    s.box(side * (half + 0.17), 2.2, front - 0.04, 0.17, 0.5, 0.12, black)
    s.box(side * (half + 0.17), 2.2, front + 0.028, 0.13, 0.42, 0.01, { color: 0x5d6a72, shine: 0.7 })
    for (let z = front + 1.5; z < -front - 0.6; z += 1.42) s.box(side * (half - 0.012), 1.79, z, 0.012, 1.24, 0.035, matt)
    s.box(side * (half + 0.004), 2.05, 0.6, 0.012, 0.018, 9.4, matt)
  }
  for (const side of [-0.42, 0.5]) s.box(side, 1.17, front + 0.02, 0.62, 0.025, 0.025, matt, 0.2)
  s.box(0, 1.92, -front + 0.005, 1.7, 0.02, 0.02, matt)
  for (let i = 0; i < 6; i++) s.box(0, 0.74 + i * 0.06, -front + 0.012, 1.3, 0.018, 0.02, matt)
  for (const z of doors) s.box(half + 0.004, 1.42, z, 0.012, 2.12, 1.36, { color: 0x0b0d10, shine: 0.05 })
  s.box(0, 0.5, front + 0.02, 1.5, 0.05, 0.05, matt)
  return height
}

export function busBody(s, kind) {
  const spec = busKinds[kind]
  roundedHull(s, { front: busFrame.front, rear: -busFrame.front, half: busFrame.half, corner: 0.3, levels: spec.levels, roof: spec.roof, leanFront, leanRear })
  undercarriage(s)
  lights(s, spec.height)
  mirrorsAndTrim(s, spec)
  for (const [z, long, wide, high] of spec.pods) {
    s.box(0, spec.height + high / 2, z, wide, high, long, spec.podTone)
    for (let i = 0; i < 5; i++) s.box(0, spec.height + high + 0.004, z - long * 0.4 + i * long * 0.2, wide * 0.7, 0.008, 0.05, matt)
  }
  return { parts: s.parts, spec: { ...spec, name: spec.name, length: 11, width: 2.5 }, frame: { ...busFrame, belt: 1.12, nose: 1, clear: 0.3 } }
}

const row = 180
const sheet = { width: 1024, height: 512 + row * routes.length }
const cells = {
  front: [0, 512, 1024, 104],
  side: [0, 512 + 104, 512, 76],
  number: [512, 512 + 104, 256, 76],
  logo: [0, 0, 512, 256],
  electric: [512, 0, 512, 128],
  metropolitan: [512, 128, 512, 100],
  plate: [512, 256, 256, 80],
}

const type = (c, weight, size) => (c.font = `${weight} ${size}px "Helvetica Neue", Arial, sans-serif`)

function paintLogos(c) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#ffffff'
  type(c, 900, 250)
  c.fillText('Red', 256, 138, 490)
  type(c, 800, 74)
  c.fillText('100% ELÉCTRICO', 768, 66, 490)
  type(c, 500, 50)
  c.fillText('Metropolitana de Movilidad', 768, 178, 490)
  c.fillStyle = '#f5f6f2'
  c.beginPath()
  c.roundRect(512, 256, 256, 80, 8)
  c.fill()
  c.fillStyle = '#15171a'
  type(c, 800, 58)
  c.fillText('LXWJ·41', 640, 298, 236)
}

function paintSigns(c) {
  c.fillStyle = '#000000'
  c.fillRect(0, 512, 1024, row * routes.length)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#ff9d2b'
  routes.forEach((route, i) => {
    const top = 512 + row * i
    type(c, 800, 88)
    c.fillText(route, 512, top + 54, 980)
    type(c, 800, 52)
    c.fillText(route, 256, top + 144, 490)
    type(c, 800, 68)
    c.fillText(route.split(' ')[0], 640, top + 144, 240)
  })
  c.fillStyle = '#000000'
  for (let y = 512; y < sheet.height; y += 6) c.fillRect(0, y, 1024, 1.6)
  for (let x = 0; x < 1024; x += 6) c.fillRect(x, 512, 1.6, sheet.height - 512)
}

const shifting = (material) => {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float varies;attribute float unit;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y-=varies*unit*${(row / sheet.height).toFixed(6)};`)
  }
  return material
}
let finishes
export function busFinishes() {
  if (finishes) return finishes
  const map = sheetTexture(sheet, (c) => {
    paintLogos(c)
    paintSigns(c)
  })
  const logos = decalFinish(map)
  const { transparent, depthWrite, polygonOffset, polygonOffsetFactor, polygonOffsetUnits } = logos
  const signs = shifting(new T.MeshBasicMaterial({ map, toneMapped: false, transparent, depthWrite, polygonOffset, polygonOffsetFactor, polygonOffsetUnits }))
  return (finishes = { logos, signs })
}

const flank = (side, z, y, long, high) => (u, v) => [side * (busFrame.half + 0.012), y + v * high, z - side * (u - 0.5) * long]

export function busLogos(kind) {
  const { patch, geometry } = applique(sheet)
  const { front } = busFrame
  const flat = { across: 1, up: 1 }
  const upstairs = kind === 'doble'
  for (const side of [-1, 1]) {
    patch(cells.logo, flank(side, upstairs ? -1.4 : 3.96, upstairs ? 2.16 : 0.74, upstairs ? 0.84 : 0.72, upstairs ? 0.42 : 0.36), flat)
    patch(cells.electric, flank(side, upstairs ? 3.4 : -1.35, upstairs ? 2.24 : 0.88, 1.3, 0.24), flat)
  }
  patch(cells.logo, (u, v) => [0.16 - u * 0.4 + 0.04, 0.64 + v * 0.2, front - 0.012], flat)
  patch(cells.plate, (u, v) => [0.2 - u * 0.4, 0.42 + v * 0.13, front - 0.02], flat)
  patch(cells.plate, (u, v) => [u * 0.4 - 0.2, 0.5 + v * 0.13, -front + 0.03], flat)
  patch(cells.electric, (u, v) => [u * 1.2 - 0.6, 1.24 + v * 0.22, -front + 0.012], flat)
  return geometry()
}

export function busSigns(kind) {
  const { patch, geometry } = applique(sheet)
  const { front } = busFrame
  const flat = { across: 1, up: 1, changes: 1 }
  const low = kind === 'doble' ? 2.32 : 2.46,
    high = kind === 'doble' ? 0.26 : 0.29
  patch(cells.front, (u, v) => [0.92 - u * 1.84, low + v * high, front + leanFront(low + v * high) - 0.035], { ...flat, across: 1 })
  patch(cells.side, flank(1, -2.05, kind === 'doble' ? 1.8 : 2.1, 1.0, 0.2), flat)
  patch(cells.number, (u, v) => [u * 0.6 - 0.3, 2.3 + v * 0.2, -front + 0.012], flat)
  return geometry()
}

const doorway = busFrame.half + 0.04
function doorLeaves(open, { box }) {
  for (const z of busFrame.doors)
    for (const side of [-1, 1]) {
      const center = z + side * (0.32 + open * 0.52)
      const out = doorway + 0.05 * Math.min(1, open * 4)
      box(0x15181c, out, 1.43, center, 0.035, 2.1, 0.62)
      box(0x26343d, out + 0.012, 1.55, center, 0.025, 1.7, 0.5)
      box(0xe8c33a, out + 0.03, 1.4, center - side * 0.22, 0.03, 0.9, 0.03)
      box(0x3a3f45, out + 0.02, 0.55, center, 0.02, 0.24, 0.54)
    }
}

export function cityBus(a, { place, park, shade, box, near }) {
  place(a, a.yaw)
  shade(0x14182d, 0, 0.04, 0, 3.1, 1, 12.2)
  park(a)
  if (near) doorLeaves(a.doors || 0, { box })
}
