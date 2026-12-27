import * as T from 'three'
import { bodyShape } from './coachwork.js'

export const patrolGreen = 0x1d5a35
const white = 0xf4f5f2

export function patrolLivery({ zone, z, side, doorFront, doorSplit }) {
  if (zone) return white
  return side && z > doorFront && z < doorSplit ? white : undefined
}

const sheet = { width: 1024, height: 512 }
const cells = {
  motto: [0, 0, 1024, 150],
  door: [0, 160, 640, 200],
  plate: [660, 160, 340, 110],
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

function paintMarkings(c) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#ffffff'
  c.font = '900 92px "Helvetica Neue", Arial, sans-serif'
  c.fillText('CARABINEROS DE CHILE', 512, 78, 1000)
  c.fillStyle = '#1d5a35'
  c.font = '900 150px "Helvetica Neue", Arial, sans-serif'
  c.fillText('RP', 112, 262)
  c.fillText('0140', 476, 262, 300)
  shield(c, 268, 250, 38)
  c.fillStyle = '#fbfbf6'
  c.fillRect(660, 160, 340, 110)
  c.fillStyle = '#15171a'
  c.font = '700 84px "Helvetica Neue", Arial, sans-serif'
  c.fillText('RP-3779', 830, 219, 310)
}

let material
export function markingMaterial() {
  if (material) return material
  const canvas = document.createElement('canvas')
  Object.assign(canvas, sheet)
  paintMarkings(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return (material = new T.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
}

export function patrolMarkings(spec, frame) {
  const shape = bodyShape(spec, frame)
  const { pointAt, columnFor, heightAt, topAt, tailColumn, columns } = shape
  const position = [],
    uv = [],
    index = []

  function patch(cell, at, across = 12, up = 4) {
    const [left, top, wide, high] = cells[cell]
    const base = position.length / 3
    for (let j = 0; j <= up; j++)
      for (let i = 0; i <= across; i++) {
        position.push(...at(i / across, j / up))
        uv.push((left + (wide * i) / across) / sheet.width, 1 - (top + high * (1 - j / up)) / sheet.height)
      }
    for (let j = 0; j < up; j++)
      for (let i = 0; i < across; i++) {
        const a = base + j * (across + 1) + i
        index.push(a, a + 1, a + across + 2, a, a + across + 2, a + across + 1)
      }
  }

  const lid = (x, z, out) => {
    const half = pointAt(columnFor(z), 1)[0] || frame.half
    const { front } = frame
    const rise = z < frame.along(spec.cowl) ? 0.034 : 0.012
    return [x, topAt(z) + rise * (1 - (x / half) ** 4) + out, Math.max(front + 0.02, z)]
  }
  const hood = frame.front + 0.62,
    wide = frame.half * 1.25
  patch('motto', (u, v) => lid((0.5 - u) * wide, hood + v * 0.2, 0.014))

  const trunk = -frame.front - 0.36
  if (spec.deck < 1) patch('motto', (u, v) => lid((u - 0.5) * wide, trunk + (1 - v) * 0.16, 0.014))

  const middle = (frame.doorFront + frame.doorSplit) / 2 + 0.03,
    long = Math.min(0.9, frame.doorSplit - frame.doorFront - 0.12)
  const low = 0.47
  for (const side of [-1, 1])
    patch('door', (u, v) => {
      const z = middle - side * (u - 0.5) * long,
        y = low + v * 0.27
      const [x] = pointAt(columnFor(z), heightAt(z, y))
      return [side * (x + 0.012), y, z]
    })

  const tail = columns.length - 1
  patch(
    'plate',
    (u, v) => {
      const x = (u - 0.5) * 0.4
      const [, y, z] = pointAt(Math.min(tail, tailColumn(Math.abs(x) / frame.half)), 0.44 + v * 0.13)
      return [x, y, z + 0.02]
    },
    4,
    1,
  )

  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}
