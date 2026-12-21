import * as T from 'three'
import { blinking, clamp } from './drive.js'

const sweep = 4.68
const gearTops = [6.4, 11.8, 18.6, 34]
const idle = 850

export function engineSpeed(speed, pedal = 0) {
  const v = Math.abs(speed)
  const top = gearTops.find((limit) => v < limit * 0.82) ?? gearTops.at(-1)
  return Math.min(5200, idle + (v / top) * 4300 + Math.max(0, pedal) * 350)
}

function face(decal, { max, major, minor, unit, red = Infinity, labels = (v) => v, size = 512 }) {
  return decal(size, size, (c) => {
    const half = size / 2
    c.translate(half, half)
    c.scale(half / 128, half / 128)
    const glow = c.createRadialGradient(0, -20, 10, 0, 0, 128)
    glow.addColorStop(0, '#2b2f35')
    glow.addColorStop(1, '#101216')
    c.fillStyle = glow
    c.beginPath()
    c.arc(0, 0, 126, 0, 7)
    c.fill()
    c.strokeStyle = '#d6352c'
    c.lineWidth = 8
    if (red < max) {
      c.beginPath()
      c.arc(0, 0, 112, -Math.PI / 2 - sweep / 2 + (red / max) * sweep, -Math.PI / 2 + sweep / 2)
      c.stroke()
    }
    c.fillStyle = '#fff3d6'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '700 23px "DM Sans Variable", sans-serif'
    for (let v = 0; v <= max + 1e-6; v += minor) {
      const a = -sweep / 2 + (v / max) * sweep
      const isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6
      c.save()
      c.rotate(a)
      c.fillRect(isMajor ? -1.8 : -0.9, -118, isMajor ? 3.6 : 1.8, isMajor ? 17 : 9)
      c.restore()
      if (isMajor) c.fillText(labels(v), 82 * Math.sin(a), -82 * Math.cos(a))
    }
    c.font = '600 14px "DM Sans Variable", sans-serif'
    c.fillStyle = '#c9c2b0'
    c.fillText(unit, 0, 46)
  })
}

function display() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 112
  const c = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  let shown
  return {
    material: new T.MeshBasicMaterial({ map, toneMapped: false }),
    write(station, clock) {
      const text = station + '|' + clock
      if (text === shown) return
      shown = text
      c.fillStyle = '#10231f'
      c.fillRect(0, 0, 512, 112)
      c.fillStyle = '#8df5c8'
      c.textBaseline = 'middle'
      c.textAlign = 'left'
      c.font = '700 44px "DM Sans Variable", sans-serif'
      c.fillText(station, 18, 60, 350)
      c.textAlign = 'right'
      c.font = '600 38px "DM Sans Variable", sans-serif'
      c.fillText(clock, 496, 60)
      map.needsUpdate = true
    },
  }
}

export function instruments(interior, { add, box, orb, decal, materials, trim, seatX }) {
  const { chrome, red, finish } = materials
  const plane = (w, h, material, x, y, z) => add(new T.PlaneGeometry(w, h), material, x, y, z, interior)
  const disc = (r, depth, material, x, y, z) => {
    const part = add(new T.CylinderGeometry(r, r, depth, 48), material, x, y, z, interior)
    part.rotation.x = Math.PI / 2
    return part
  }

  function dial(x, y, r, options) {
    disc(r * 1.09, 0.02, chrome, x, y, -0.522)
    plane(r * 2, r * 2, face(decal, options), x, y, -0.5105)
    const needle = box(r * 0.045, r * 1.02, 0.002, red, x, y, -0.507, 0.0008, interior)
    needle.geometry.translate(0, r * 0.36, 0)
    disc(r * 0.11, 0.008, trim, x, y, -0.505)
    let value = 0
    return (goal, dt, ease = 9) => {
      value += (clamp(goal, 0, options.max) - value) * (1 - Math.exp(-dt * ease))
      needle.rotation.z = sweep / 2 - (value / options.max) * sweep
    }
  }

  function binnacle() {
    box(0.45, 0.232, 0.05, trim, seatX, 0.888, -0.553, 0.024, interior)
    box(0.47, 0.022, 0.13, trim, seatX, 1.01, -0.52, 0.01, interior)
    return {
      speed: dial(seatX - 0.112, 0.89, 0.085, { max: 160, major: 20, minor: 5, unit: 'km/h' }),
      engine: dial(seatX + 0.112, 0.89, 0.085, {
        max: 6000,
        major: 1000,
        minor: 250,
        unit: 'rpm × 1000',
        red: 4500,
        labels: (v) => v / 1000,
      }),
      fuel: dial(seatX, 0.938, 0.027, {
        max: 100,
        major: 100,
        minor: 25,
        unit: 'bencina',
        labels: (v) => (v ? 'F' : 'E'),
        size: 256,
      }),
    }
  }

  function warningLights() {
    const lamp = (x, color) => {
      const material = finish(color)
      orb(0.0085, 0.0085, 0.005, material, x, 0.83, -0.525, interior)
      return material
    }
    const signals = [-1, 1].map((side) => [side, lamp(seatX + side * 0.014, 0x1d4a30)])
    return (car) => {
      for (const [side, material] of signals) material.emissive.setHex(blinking(car, side) ? 0x37ff86 : 0)
    }
  }

  function radio() {
    const x = 0.045,
      y = 0.9
    box(0.27, 0.088, 0.03, chrome, x, y, -0.541, 0.012, interior)
    box(0.258, 0.076, 0.03, trim, x, y, -0.535, 0.009, interior)
    const screen = display()
    plane(0.158, 0.035, screen.material, x, y + 0.012, -0.5185)
    for (const side of [-1, 1]) {
      disc(0.0185, 0.03, chrome, x + side * 0.105, y + 0.006, -0.514)
      disc(0.0125, 0.034, trim, x + side * 0.105, y + 0.006, -0.512)
    }
    for (let i = -2; i <= 2; i++) box(0.026, 0.0125, 0.012, materials.ivory, x + i * 0.0315, y - 0.022, -0.519, 0.003, interior)
    return screen
  }

  function ventilation() {
    for (const x of [0.045 - 0.075, 0.045 + 0.075]) {
      box(0.128, 0.05, 0.014, trim, x, 0.809, -0.541, 0.008, interior)
      for (let i = -1; i <= 1; i++) box(0.114, 0.004, 0.012, chrome, x, 0.809 + i * 0.013, -0.533, 0.0015, interior)
    }
    for (const x of [-0.115, 0.205]) {
      disc(0.0145, 0.026, materials.ivory, x, 0.809, -0.527)
      box(0.003, 0.02, 0.004, trim, x, 0.812, -0.513, 0.001, interior)
    }
  }

  const gauges = binnacle()
  const signalLights = warningLights()
  const screen = radio()
  ventilation()
  return (car, dt, { station, clock }) => {
    gauges.speed(Math.abs(car.speed) * 3.6, dt)
    gauges.engine(car.damage >= 100 || car.fuel === 0 ? 0 : engineSpeed(car.speed, car.pedal), dt, 6)
    gauges.fuel(car.fuel ?? 100, dt)
    signalLights(car)
    screen.write(station, clock)
  }
}
