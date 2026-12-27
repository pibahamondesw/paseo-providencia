import * as T from 'three'
import { persona } from './persona.js'
import { solvePosture, strideAngle, writeBones } from './posture.js'
import { strideFor } from './tread.js'
import { folkRenderer } from './folk.js'
import { dressFor, fabrics, patterns } from './wardrobe.js'

const canopy = () => new T.ConeGeometry(0.5, 0.24, 10, 1, true)
const tones = new Map()
function tone(hex) {
  if (!tones.has(hex)) tones.set(hex, new T.Color(hex))
  return tones.get(hex)
}

const coverage = { trousers: 1.1, shorts: 0.42, skirt: 0, dress: 0 }
const hemline = { trousers: 0.9, shorts: 0.9, skirt: 1.01, dress: 0.86 }

const helmets = [0xf0f1ee, 0x1c1e22, 0xc9302c, 0x2b5f9e, 0xd9e03a, 0x3d4247]
const wearsHelmet = (p) => (p.seed * 2.71) % 1 > 0.18

function accessoriesOf(look, p) {
  const worn = []
  if (p.moto) return ['motorcyclist']
  const tucked = look.hat || (p.bike && wearsHelmet(p))
  if (look.hairStyle !== 'bald') worn.push(tucked && look.hairStyle === 'curly' ? 'short' : look.hairStyle)
  if (p.bike && wearsHelmet(p)) worn.push('cyclist')
  else if (look.hat && !p.bike) worn.push(look.beanie ? 'beanie' : 'cap')
  if (look.glasses && !look.shades) worn.push('glasses')
  if (look.collar) worn.push('collar')
  if (look.hood) worn.push('hood')
  if (look.scarf) worn.push('scarf')
  if (look.coat && !(p.sit > 0.5)) worn.push('coat')
  return worn
}

export function figures(scene, batch, tools) {
  const { box, soft, orb, rod } = tools
  const umbrella = batch(canopy(), 160)
  const folk = folkRenderer(scene)

  function dress(row, look, p, seated, time) {
    let i = row * folk.stride + folk.colorsAt
    const write = (hex, extra) => {
      const { r, g, b } = tone(hex)
      folk.data[i++] = r
      folk.data[i++] = g
      folk.data[i++] = b
      folk.data[i++] = extra
    }
    const skirted = coverage[look.garment] === 0
    const blink = (time * 0.31 + look.girth * 9 + p.seed) % 1 > 0.965 ? 1 : 0
    write(look.skin, look.sleeve >= 1 ? 1.5 : look.sleeve)
    write(look.layer ?? look.top, skirted && seated ? 0.5 : coverage[look.garment])
    write(look.top, look.layer ? 1 : 0)
    write(look.bottom, look.belt || look.stripe ? 1 : hemline[look.garment])
    write(look.shoes, look.girth)
    write(look.hair, look.beard ? 1 : 0)
    write(look.stripe ?? 0, look.stripe ? 1 : 0)
    write(p.moto ? look.top : p.bike ? helmets[Math.floor(p.seed * 5.3) % helmets.length] : (look.hat ?? 0), blink)
    folk.data[i++] = look.layer ? 0.02 : look.neckline
    folk.data[i++] = look.female ? 1 : 0
    folk.data[i++] = look.belt ? 1 : 0
    folk.data[i++] = look.garment === 'dress' ? 0.56 : 0.46
    write(look.leather, look.bag === 'messenger' ? 1 : look.bag === 'backpack' && !seated ? 2 : 0)
    write(look.scarf ?? look.accent ?? 0xf3efe6, patterns[look.pattern] ?? 0)
    const flags = [
      [fabrics[look.fabric] ?? 0, look.wide ?? 0, look.loose ?? 0, look.blazer ? 2 : look.layer ? 1 : 0],
      [Number(!!look.shades), Number(!!look.trainers), Number(look.garment === 'dress'), Number(!!look.pocket)],
    ]
    for (const values of flags) for (const value of values) folk.data[i++] = value
  }

  const shaded = (hex) => tone(hex).clone().multiplyScalar(0.72).getHex()
  function carried(look, p, y, z, girth, hands, shoulder, posture) {
    if (look.bag === 'backpack' && !p.sit) {
      const shade = shaded(look.leather)
      const tilt = posture.pitch
      const onBack = (up, out) => posture.onChest([0, up, 0.1 * girth + 0.08 + out])
      soft(look.leather, ...onBack(1.24, 0), 0.27, 0.4, 0.14, tilt)
      soft(shade, ...onBack(1.15, 0.075), 0.21, 0.17, 0.06, tilt)
      box(shade, ...onBack(1.3, 0.066), 0.23, 0.012, 0.02, tilt)
      const [, top, depth] = onBack(1.445, -0.02)
      rod(shade, -0.03, top, depth, 0.03, top, depth, 0.018)
    } else if (look.bag === 'handbag') {
      const x = 0.225 * girth
      soft(look.leather, x, y - 0.02, z + 0.03, 0.085, 0.19, 0.25)
      box(shaded(look.leather), x + 0.044, y + 0.03, z + 0.03, 0.008, 0.085, 0.24)
      box(0xc9b27a, x + 0.05, y - 0.008, z + 0.03, 0.01, 0.022, 0.03)
      for (const end of [-0.09, 0.13]) rod(look.leather, x - 0.01, y + 0.07, z + end, shoulder[0] + 0.012, shoulder[1] + 0.045, shoulder[2] + end * 0.18, 0.014)
    }
    else if (look.bag === 'messenger') {
      soft(look.leather, -0.24 * girth, y - 0.04, z + 0.03, 0.09, 0.22, 0.31)
    }
    const [right, left] = hands
    if (look.activity === 'bags')
      for (const [i, hand] of hands.entries())
        soft(i ? 0xe9d8b8 : 0x9c3f48, hand[0], hand[1] - 0.2, hand[2], 0.12, 0.28, 0.24)
    if (look.activity === 'coffee')
      tools.tire(0xf4f0e6, right[0], right[1] + 0.045, right[2] - 0.03, 0.11, 0.07, 0.07, 0, 0, Math.PI / 2)
    if (look.activity === 'cane')
      rod(0x6b4a32, right[0], right[1], right[2], right[0] + 0.02, 0.02, right[2] - 0.06, 0.028)
    if (look.activity === 'book' || look.activity === 'tablet') {
      const x = (right[0] + left[0]) / 2,
        h = (right[1] + left[1]) / 2 + 0.05,
        d = (right[2] + left[2]) / 2
      if (look.activity === 'tablet') box(0x20242b, x, h, d, 0.24, 0.18, 0.015, -0.7)
      else
        for (const side of [-1, 1]) {
          box(look.leather, x + side * 0.066, h, d, 0.14, 0.19, 0.018, -0.75, 0, side * 0.2)
          box(0xfaf5e6, x + side * 0.064, h + 0.011, d + 0.008, 0.125, 0.175, 0.014, -0.75, 0, side * 0.2)
        }
    }
    if (look.activity === 'newspaper')
      box(0xe7e3d8, right[0], right[1] + 0.02, right[2], 0.05, 0.3, 0.08, 0.6)
  }

  function person(p, step, level, time) {
    const look = persona(p)
    const { girth } = look
    const row = folk.enlist()
    if (row < 0) return
    const seated = (p.sit ?? 0) > 0.5
    const moving = p.speed === 0 || step === 0 || p.bike || p.moto || p.idle ? 0 : 1 - (p.sit ?? 0)
    const stride = p.tread && !p.incident
      ? strideFor(p.tread, look, { step, yaw: p.yaw, time })
      : { amount: p.motion ?? moving, angle: p.bike ? step : strideAngle(step / 5, look.gait, look.height) }
    stride.amount *= 1 - (p.sit ?? 0)
    const posture = solvePosture(p, look, { ...stride, time })
    writeBones(folk.data, row * folk.stride, tools.root.matrix, posture)
    dress(row, look, p, seated, time)
    folk.show(row, tools.visibility(), {
      fine: level > 1,
      female: look.female,
      skirted: coverage[look.garment] === 0 && !seated && !p.bike && !p.moto,
      accessories: accessoriesOf(look, p),
    })
    const [, y, z] = posture.hips
    const hands = [posture.limbs[1].hand, posture.limbs[-1].hand]
    if (p.nozzleHand) p.nozzleHand.set(...hands[0]).applyMatrix4(tools.root.matrix)
    if (p.umbrella) {
      const [x, h, d] = hands[1]
      const top = posture.headAt[1] + 0.52
      rod(0x2a2c31, x, h - 0.1, d, x, top + 0.06, d + 0.1, 0.018)
      umbrella(p.umbrella, x, top, d + 0.1, 1.06, 1, 1.06)
    }
    if (p.customer && p.bag) tools.paperBag(hands[1][0], hands[1][1] - 0.032, hands[1][2])
    else if (p.bag) tools.paperBag(hands[0][0], hands[0][1] - 0.032, hands[0][2])
    if (p.light && !p.incident) {
      const [x, y, z] = hands[0]
      if (p.activity === 'donations') {
        tools.tire(0xd0a860, x, y + 0.05, z - 0.04, 0.15, 0.12, 0.12, 0, 0, Math.PI / 2)
        tools.tire(0x433226, x, y + 0.127, z - 0.04, 0.005, 0.102, 0.102, 0, 0, Math.PI / 2)
      } else {
        const h = (y + hands[1][1]) / 2,
          d = (z + hands[1][2]) / 2
        box(0xbc8a51, 0, h, d, 0.43, 0.11, 0.29)
        box(0x88582e, 0, h + 0.035, d, 0.446, 0.034, 0.3)
        if (p.activity === 'strawberries') {
          for (let i = -2; i <= 2; i++)
            for (let j = -1; j <= 1; j++) {
              orb(0xde302c, i * 0.078, h + 0.065, d + j * 0.084, 0.078, 0.083, 0.078)
              orb(0x578333, i * 0.078, h + 0.105, d + j * 0.084, 0.044, 0.015, 0.04)
            }
        } else {
          for (let i = -4; i <= 4; i++) {
            const u = i * 0.04
            rod(0x76a346, u, h + 0.05, d + 0.08, u, h + 0.26, d - 0.12, 0.035)
            orb(0x355f36, u, h + 0.26, d - 0.12, 0.043, 0.053, 0.043)
          }
        }
      }
      return
    }
    if (!level || p.moto) return
    if (look.activity === 'headphones') {
      const [x, h, d] = posture.headAt
      const c = Math.cos(posture.headTurn),
        s = Math.sin(posture.headTurn)
      for (const side of [-1, 1])
        orb(0x1a1b1f, x + side * 0.088 * c, h + 0.1, d + 0.01 - side * 0.088 * s, 0.035, 0.075, 0.062)
    }
    if (look.activity === 'phone' || look.activity === 'call') {
      const [x, h, d] = hands[0]
      const calling = look.activity === 'call'
      if (calling) box(0x16181d, x - 0.012, h + 0.02, d - 0.01, 0.012, 0.145, 0.07, 0.25)
      else {
        box(0x16181d, x, h + 0.035, d - 0.02, 0.072, 0.145, 0.011, -0.75)
        tools.glow(0xbfe0ff, x, h + 0.041, d - 0.013, 0.063, 0.128, 0.005, -0.75)
      }
    }
    carried(look, p, y, z, girth, hands, posture.limbs[1].shoulder, posture)
    if (p.dog) return hands[0]
  }

  function stroller(color) {
    soft(color, 0, 0.62, -0.72, 0.42, 0.3, 0.66)
    soft(0x2a2f3a, 0, 0.86, -0.5, 0.44, 0.3, 0.36, 0.3)
    orb(0xf0c3a0, 0, 0.8, -0.78, 0.15)
    for (const side of [-1, 1]) {
      rod(0x8d949c, side * 0.2, 1.02, -0.36, side * 0.2, 0.16, -0.95, 0.025)
      rod(0x8d949c, side * 0.2, 0.55, -0.62, side * 0.2, 0.14, -0.46, 0.025)
      for (const at of [-0.95, -0.46]) tools.tire(0x1c1e23, side * 0.21, 0.11, at, 0.045, 0.22, 0.22)
    }
    rod(0x2a2f3a, -0.2, 1.02, -0.36, 0.2, 1.02, -0.36, 0.03)
  }

  return { person, stroller, heightOf: (p) => persona(p).height, begin(season) {
      dressFor(season)
      folk.begin()
    }, finish: folk.finish }
}
