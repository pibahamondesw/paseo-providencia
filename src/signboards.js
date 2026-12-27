import * as T from 'three'
import { point } from './rules.js'
import { paintSign } from './brands.js'

const sheet = 1024,
  rowHigh = 64

export function shelves(widths) {
  let row = 0,
    used = 0
  const spots = widths.map((wide) => {
    if (used + wide > sheet) {
      row++
      used = 0
    }
    const spot = { left: used, row }
    used += wide
    return spot
  })
  return { spots, rows: row + 1 }
}

export function signLedger(batch, limit = 230) {
  const entries = []
  return {
    add(sign, wall, { t = 0, y, half, high = 0.52, out }) {
      if (entries.length >= limit) return
      const at = (o, h) => {
        const p = point(wall, out, o)
        return [p.x, h, p.z]
      }
      batch.face(at(t + half, y), at(t - half, y), at(t - half, y + high), at(t + half, y + high), 0xffffff)
      entries.push({ sign, wide: Math.min(sheet, Math.max(rowHigh, Math.round((rowHigh * 2 * half) / high))) })
    },
    mesh() {
      if (!entries.length) return null
      const { spots, rows } = shelves(entries.map(({ wide }) => wide))
      const canvas = document.createElement('canvas')
      canvas.width = sheet
      canvas.height = rows * rowHigh
      const c = canvas.getContext('2d')
      entries.forEach(({ sign, wide }, i) => {
        const { left, row } = spots[i]
        c.save()
        c.translate(left, row * rowHigh)
        c.beginPath()
        c.rect(0, 0, wide, rowHigh)
        c.clip()
        paintSign(c, sign, wide)
        c.restore()
        const [from, to] = [(left + 0.5) / sheet, (left + wide - 0.5) / sheet]
        const [low, top] = [1 - (row + 1) / rows + 0.5 / canvas.height, 1 - row / rows - 0.5 / canvas.height]
        batch.uv.splice(i * 8, 8, from, low, to, low, to, top, from, top)
      })
      const map = new T.CanvasTexture(canvas)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 8
      const mesh = batch.mesh(new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0, alphaTest: 0.4 }))
      mesh.userData.sign = true
      return mesh
    },
  }
}
