import * as T from 'three'
import { humpHeight, leftLaneOffset, point } from './rules.js'
import { litPaint } from './surfaces.js'

const symbols = ['stop', 'yield', 'bump', 'cross', 20, 30, 40, 50, 60, 70, 'bus']
export function signTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256 * symbols.length
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  symbols.forEach((type, i) => {
    ctx.save()
    ctx.translate(i * 256 + 128, 128)
    const shape = (sides, radius, angle, fill, stroke, width) => {
      ctx.beginPath()
      for (let j = 0; j < sides; j++) {
        const a = angle + (j * Math.PI * 2) / sides
        ctx.lineTo(radius * Math.sin(a), radius * Math.cos(a))
      }
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
      ctx.strokeStyle = stroke
      ctx.lineWidth = width
      ctx.lineJoin = 'round'
      ctx.stroke()
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '900 72px Arial'
    const red = '#db1623',
      ink = '#141b21'
    if (type === 'bus') {
      ctx.fillStyle = '#efb842'
      ctx.font = '900 102px Arial'
      ctx.fillText('SOLO', 0, -58, 218)
      ctx.fillText('BUS', 0, 60, 210)
    } else if (type === 'stop') {
      shape(8, 127, Math.PI / 8, red, 'white', 9)
      ctx.fillStyle = 'white'
      ctx.fillText('PARE', 0, 6, 199)
    } else if (type === 'yield') {
      ctx.translate(0, 26)
      ctx.scale(1, 0.79)
      shape(3, 142, 0, 'white', red, 23)
    } else if (type === 'cross' || type === 'bump') {
      shape(4, 122, 0, '#ffcd24', ink, 9)
      ctx.strokeStyle = ctx.fillStyle = ink
      if (type === 'bump') {
        ctx.beginPath()
        ctx.moveTo(-72, 14)
        ctx.bezierCurveTo(-39, 14, -48, -21, 0, -21)
        ctx.bezierCurveTo(48, -21, 39, 14, 72, 14)
        ctx.lineTo(72, 28)
        ctx.lineTo(-72, 28)
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.arc(-9, -51, 13, 0, 7)
        ctx.fill()
        ctx.lineWidth = 13
        ctx.lineCap = 'round'
        ctx.stroke(new Path2D('M-33 40 L-8 5 L-4 -29 L19 -12 L18 5 M-4 -26 L-24 -5 L-47 3 M-6 0 L26 41'))
        ctx.fillRect(-48, 53, 96, 7)
      }
    } else {
      shape(64, 109, 0, 'white', red, 28)
      ctx.fillStyle = ink
      ctx.font = 'bold 125px Arial'
      ctx.fillText(type, 0, 7)
    }
    ctx.restore()
  })
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function busMarkings(batch, s, cross) {
  const count = s.oneWay ? s.lanes : Math.floor(s.lanes / 2)
  for (const sign of s.oneWay ? [s.oneWay] : [-1, 1]) {
    for (let i = 0; i < count; i++) {
      if (!(s.busMask & (1 << i))) continue
      const offset = s.width - (i + 0.5) * s.laneWidth
      for (let t = 22 - (s.start % 45); t < s.length - 3; t += 45) {
        if (t < 3 || cross(t, sign * offset) < 4 || s.marks.some((m) => Math.abs(t - m.t) < 7)) continue
        const corner = (side, end) => {
          const p = point(s, t + end * sign * 2.55, sign * (offset + side * 1.15))
          return [p.x, 0.018, p.z]
        }
        batch.face(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), 0xe6e5dc)
        const left = symbols.indexOf('bus') / symbols.length
        batch.uv.splice(-8, 8, left, 0, 1, 0, 1, 1, left, 1)
      }
    }
  }
}

export function panel(batch, m, offset, t, type) {
  const i = symbols.indexOf(type)
  if (i === -1) return
  const corner = (side, y) => {
    const { x, z } = point(m, t - 0.105, offset + side * 0.56)
    return [x, y, z]
  }
  batch.face(corner(-1, 2), corner(1, 2), corner(1, 3.12), corner(-1, 3.12), 0xffffff)
  const l = i / symbols.length,
    r = (i + 1) / symbols.length
  batch.uv.splice(-8, 8, l, 0, r, 0, r, 1, l, 1)
}

export const signFace = (lighting) => ({
  key: () => 'one sided sign',
  compile(shader) {
    litPaint(shader, lighting)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nif(!gl_FrontFacing)diffuseColor.rgb=vec3(.33,.35,.36);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(!gl_FrontFacing)totalEmissiveRadiance=vec3(0.);')
  },
})

export function signalHeads(m) {
  const heads = [[m.post, 3.7, -1.65]]
  if (m.leftTurn) {
    const lane = leftLaneOffset(m)
    heads.push([lane, 5.72, -1.65, true], [lane + m.s.laneWidth, 5.72, -1.65])
  } else if (m.width > 5) heads.push([m.oneWay ? 0 : 2.3, 5.72, -1.65])
  if (m.repeater) {
    heads.push([m.repeater.offset, 3.7, m.repeater.t])
    if (m.leftTurn) heads.push([m.repeater.offset - 0.76, 3.7, m.repeater.t, true])
  }
  return heads
}

function paintLeftTurn(b, m, white) {
  const lane = leftLaneOffset(m)
  const corner = (t, side) => {
    const p = point(m, t, lane + side)
    return [p.x, 0.023, p.z]
  }
  b.strip(m, -12, -8.3, lane + 0.4, 0.33, 0.023, white)
  b.strip(m, -8.3, -7.8, lane + 0.14, 0.85, 0.023, white)
  b.face(corner(-9, -0.285), corner(-7.1, -0.285), corner(-8.05, -1.15), null, white)
  if (m.leftTurn !== 'shared') return
  b.strip(m, -7.8, -6.6, lane + 0.4, 0.33, 0.023, white)
  b.face(corner(-6.6, 0), corner(-6.6, 0.8), corner(-5.4, 0.4), null, white)
}

export function paintControl(b, panels, m) {
  const w = m.width
  const block = (t, o, y, width, height, depth, color) => {
    const { x, z } = point(m, t, o)
    b.block(x, y, z, width, height, depth, color, m.yaw)
  }
  const pole = 0x37434a,
    galvanized = 0x9aa0a1,
    white = 0xfffae6
  const post = m.post
  if (m.type === 'bump') {
    if (m.paint)
      for (let i = -6; i < 6; i++) {
        const a = i * 0.3,
          d = a + 0.3
        const p = (t, o) => {
          const { x, z } = point(m, t, o)
          return [x, humpHeight(t) + 0.027, z]
        }
        for (let o = -w + 0.17; o < w - 0.18; o += 0.74) {
          const r = Math.min(w - 0.17, o + 0.74)
          const stripe = Math.round((o + w) / 0.74) % 2
          const color = m.raisedCrossing ? (stripe ? white : 0x666876) : stripe ? 0xfcc13c : 0x34343a
          b.face(p(a, r), p(d, r), p(d, o), p(a, o), color)
        }
      }
    block(-9, post, 0, 0.07, 3.1, 0.07, galvanized)
    panel(panels, m, post, -9, 'bump')
    return
  }
  if (m.paint && !m.raisedCrossing) {
    if (m.type === 'light' || m.type === 'exit') {
      for (const t of [-1.32, 1.32]) b.strip(m, t - 0.1, t + 0.1, 0, w * 2 - 0.3, 0.026, white)
    } else for (let o = -w + 0.58; o < w - 0.3; o += 0.84) b.strip(m, -1.38, 1.38, o, 0.45, 0.026, white)
  }
  if (m.type === 'exit') return
  const half = m.oneWay ? 0 : w / 2
  const span = m.oneWay ? w * 2 : w
  if (m.type === 'yield') {
    for (let o = half - span / 2 + 0.4; o < half + span / 2; o += 0.82)
      b.strip(m, -2.46, -2.05, o, 0.52, 0.023, white)
  } else b.strip(m, -2.46, -2.05, half, span - 0.42, 0.023, white)
  if (m.type === 'light') {
    if (m.leftTurn) paintLeftTurn(b, m, white)
    for(const {x,z,shared,side} of m.pedestrians??[]){
      if(!shared)b.block(x,0,z,.11,2.98,.11,pole)
    }
    let arm = false
    for (const [o, h, t, arrow] of signalHeads(m)) {
      if (h > 5) {
        if (!arm) block(t, (post + o) / 2, 6.42, Math.abs(post - o) + 0.21, 0.15, 0.16, pole)
        arm = true
        block(t, o, 6.27, 0.11, 0.24, 0.11, pole)
      } else if (arrow) {
        block(t, o + 0.38, h, 0.88, 0.12, 0.12, pole)
      } else {
        block(t, o, 0, 0.155, t < 0 && w > 5 ? 6.58 : 4.55, 0.155, pole)
        block(t, o, 0, 0.28, 0.62, 0.28, pole)
      }
    }
  } else {
    block(-1.65, post, 0, 0.07, 3.14, 0.07, galvanized)
    panel(panels, m, post, -1.65, m.type)
  }
  if (m.postLimit) {
    block(-30, m.postLimit, 0, 0.07, 3.1, 0.07, galvanized)
    panel(panels, m, m.postLimit, -30, m.limit)
  }
}
