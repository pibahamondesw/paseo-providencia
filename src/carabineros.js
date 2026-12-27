import { applique, decalFinish, sheetTexture } from './applique.js'
import { bodyShape } from './coachwork.js'

export const patrolGreen = 0x2a7a3c
const white = 0xf4f5f2

export function patrolLivery({ zone, z, side, doorFront, doorSplit }) {
  if (zone) return white
  return side && z > doorFront && z < doorSplit ? white : undefined
}

export const patrolUnits = ['RP 3489', 'Z 8932', 'RP 4277', 'Z 7461', 'RP 2956', 'Z 8104', 'RP 5120', 'Z 6618']
const jeeps = ['durango', 'xtrail']
export function unitOf({ model, seed = 0 }) {
  const prefix = jeeps.includes(model) ? 'Z' : 'RP'
  const fitting = patrolUnits.flatMap((unit, i) => (unit.startsWith(prefix) ? [i] : []))
  return fitting[Math.floor(Math.abs(seed)) % fitting.length]
}

const row = 200,
  heading = 150
const sheet = { width: 1024, height: heading + 10 + row * patrolUnits.length }
const cells = {
  motto: [0, 0, 1024, heading],
  door: [0, heading + 10, 640, 190],
  plate: [660, heading + 10, 340, 112],
}

function shield(c, x, y, size) {
  c.beginPath()
  c.moveTo(x - size, y - size)
  c.quadraticCurveTo(x, y - size * 1.3, x + size, y - size)
  c.lineTo(x + size, y + size * 0.3)
  c.quadraticCurveTo(x + size * 0.8, y + size, x, y + size * 1.35)
  c.quadraticCurveTo(x - size * 0.8, y + size, x - size, y + size * 0.3)
  c.closePath()
  c.fill()
  c.strokeStyle = '#ffffff'
  c.lineWidth = size * 0.16
  c.lineCap = 'round'
  for (const lean of [-1, 1]) {
    c.beginPath()
    c.moveTo(x - lean * size * 0.55, y + size * 0.55)
    c.lineTo(x + lean * size * 0.55, y - size * 0.6)
    c.stroke()
  }
}

const bold = (size) => `900 ${size}px "Helvetica Neue", Arial, sans-serif`

function paintUnit(c, unit, top) {
  const [prefix, number] = unit.split(' ')
  c.fillStyle = '#1f6a34'
  c.font = bold(122)
  c.fillText(prefix, 112, top + 72)
  c.fillText(number, 470, top + 72, 300)
  shield(c, 262, top + 62, 34)
  c.fillStyle = '#1f6a34'
  c.font = bold(36)
  c.fillText('19ª COMISARÍA PROVIDENCIA', 320, top + 160, 600)
  c.fillStyle = '#0d0e10'
  c.beginPath()
  c.roundRect(660, top, 340, 112, 12)
  c.fill()
  c.strokeStyle = '#e9ebe8'
  c.lineWidth = 4
  c.stroke()
  c.fillStyle = '#f7f8f5'
  c.font = bold(24)
  c.fillText('CARABINEROS DE CHILE', 830, top + 24, 310)
  c.font = bold(72)
  c.fillText(unit.replace(' ', '-'), 830, top + 74, 310)
}

function paintMarkings(c) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#ffffff'
  c.font = bold(92)
  c.fillText('CARABINEROS DE CHILE', 512, 78, 1000)
  patrolUnits.forEach((unit, i) => paintUnit(c, unit, heading + 10 + row * i))
}

let material
export function markingMaterial() {
  if (material) return material
  material = decalFinish(sheetTexture(sheet, paintMarkings))
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float varies;attribute float unit;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>\nvMapUv.y-=varies*unit*${(row / sheet.height).toFixed(6)};`,
      )
  }
  return material
}

export function patrolMarkings(spec, frame) {
  const { pointAt, columnFor, heightAt, topAt, tailColumn, noseColumn, columns } = bodyShape(spec, frame)
  const { patch, geometry } = applique(sheet)
  const lid = (x, z, out) => {
    const half = pointAt(columnFor(z), 1)[0] || frame.half
    const { front } = frame
    const rise = z < frame.along(spec.cowl) ? 0.034 : 0.012
    return [x, topAt(z) + rise * (1 - (x / half) ** 4) + out, Math.max(front + 0.02, z)]
  }
  const hood = frame.front + 0.62,
    wide = frame.half * 1.25
  patch(cells.motto, (u, v) => lid((0.5 - u) * wide, hood + v * 0.2, 0.014))

  const trunk = -frame.front - 0.36
  if (spec.deck < 1) patch(cells.motto, (u, v) => lid((u - 0.5) * wide, trunk + (1 - v) * 0.16, 0.014))

  const middle = (frame.doorFront + frame.doorSplit) / 2 + 0.03,
    long = Math.min(0.9, frame.doorSplit - frame.doorFront - 0.12)
  const low = 0.45
  for (const side of [-1, 1])
    patch(
      cells.door,
      (u, v) => {
        const z = middle - side * (u - 0.5) * long,
          y = low + v * 0.27
        const [x] = pointAt(columnFor(z), heightAt(z, y))
        return [side * (x + 0.012), y, z]
      },
      { changes: 1 },
    )

  const flat = { across: 4, up: 1, changes: 1 }
  const tail = columns.length - 1
  patch(
    cells.plate,
    (u, v) => {
      const x = (u - 0.5) * 0.4
      const [, y, z] = pointAt(Math.min(tail, tailColumn(Math.abs(x) / frame.half)), 0.435 + v * 0.14)
      return [x, y, z + 0.024]
    },
    flat,
  )
  patch(
    cells.plate,
    (u, v) => {
      const x = (0.5 - u) * 0.4
      const [, y, z] = pointAt(Math.max(0, noseColumn(Math.abs(x) / frame.half)), 0.31 + v * 0.14)
      return [x, y, z - 0.022]
    },
    flat,
  )
  return geometry()
}
