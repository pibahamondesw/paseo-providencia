import { randomSource } from './drive.js'
import { pavement } from './terrain.js'
import { conifer, palm } from './evergreens.js'
import { limb } from './limb.js'

const foliage = {
  plane: [0x659239, 0x91b644, 0xb4cb53],
  oak: [0x387850, 0x54994f, 0x8dbd56],
  acacia: [0x668739, 0x97aa3b, 0xc6cc55],
  quillay: [0x498476, 0x63a763, 0x8bc379],
  jacaranda: [0x8967a0, 0xb08ac7, 0xd4a6e3],
  poplar: [0x4f7f3b, 0x74a046, 0x9abf5a],
}
const bark = {
  plane: [0xb5a68c, 0x8d7f69],
  oak: [0x5d4433, 0x4a3629],
  acacia: [0x7d5a3f, 0x6a4a35],
  quillay: [0x6f6259, 0x574c45],
  jacaranda: [0x8a7a6a, 0x6f6156],
  poplar: [0x9c9583, 0x7f7869],
}
const species = ['plane', 'oak', 'acacia', 'quillay', 'jacaranda', 'plane', 'oak', 'palm']
const fraction = (value) => value - Math.floor(value)

export function treeShape(seed, clearance) {
  const roll = fraction(seed * 13.7),
    size = fraction(seed * 47.3)
  if (clearance < 1.1) return null
  const kind = clearance < 2.5 ? 'poplar' : species[Math.floor(roll * species.length)]
  if (kind === 'poplar')
    return {
      kind,
      seed,
      height: 4.4 + size * 2.2,
      crown: Math.min(0.95, clearance * 0.62),
      girth: 0.11 + size * 0.04,
    }
  if (kind === 'palm')
    return { kind, seed, height: 5.6 + size * 3, crown: Math.min(2.2, clearance * 0.85), girth: 0.19 }
  return {
    kind,
    seed,
    height: 3.9 + size * 2.6,
    crown: Math.min(1.6 + size * 1.15, clearance / 1.62),
    girth: { plane: 0.2, oak: 0.25, acacia: 0.13, quillay: 0.17, jacaranda: 0.16 }[kind] * (0.8 + size * 0.5),
  }
}

function colors(batch,kind,seed){
  if(kind==='quillay')return foliage[kind]
  switch(batch.season){
    case 1:return kind==='jacaranda'||kind==='acacia'?[0x718438,0x97a246,0xbabc5c]:foliage[kind]
    case 2:return seed%1>.45?[0x91432a,0xc76323,0xe89234]:[0xaa6b23,0xd89e31,0xf1bf56]
    case 3:return [0x4f5c43,0x687355,0x7a815b]
    case 4:return seed%1<.17?[0xa26074,0xe492a7,0xffc5d6]:foliage[kind]
    default:return foliage[kind]
  }
}

function poplar(batch, x, z, shape, random) {
  const { height, crown, girth } = shape
  const [light, dark] = bark.poplar
  limb(batch, [x, 0, z], [x, height * 0.55, z], girth * 1.3, girth, shape.seed % 1 < 0.5 ? light : dark)
  for (let i = 0; i < 4; i++)
    batch.leaves(
      x,
      height * 0.52 + i * crown * 1.05,
      z,
      crown * (1 - i * 0.17),
      colors(batch,shape.kind,shape.seed)[Math.min(2, i)],
      random,
    )
}

function broadleaf(batch, x, z, shape, random) {
  const { kind, height, crown, girth, seed } = shape
  const [light, dark] = bark[kind]
  const tone = fraction(seed * 3.3) < 0.5 ? light : dark
  const angle = seed * 40
  const bend = { acacia: 0.45, quillay: 0.3, jacaranda: 0.25 }[kind] ?? 0.1
  const forkAt = height * { plane: 0.62, oak: 0.5, acacia: 0.55, quillay: 0.38, jacaranda: 0.42 }[kind]
  const fork = [x + Math.cos(angle) * bend, forkAt, z + Math.sin(angle) * bend]
  if (kind === 'oak' || kind === 'plane') limb(batch, [x, 0, z], [x, 0.4, z], girth * 1.9, girth * 1.1, dark)
  limb(batch, [x, 0, z], fork, girth * 1.15, girth * 0.82, tone)
  if (batch.season === 3 && kind !== 'quillay' && seed % 1 < 0.72) {
    const branch = randomSource(Math.floor(seed * 1e6))
    function grow(base, heading, reach, rise, radius, depth) {
      const bend = heading + (branch() - 0.5) * 1.35
      const end = [base[0] + Math.cos(bend) * reach, base[1] + rise, base[2] + Math.sin(bend) * reach]
      limb(batch, base, end, radius, radius * (depth ? 0.63 : 0.12), depth > 1 ? dark : tone, depth > 1 ? 4 : 3)
      if (!depth) return
      grow(end, bend, reach * (0.44 + branch() * 0.48), rise * (0.55 + branch() * 0.36), radius * 0.64, depth - 1)
      const split = 0.45 + branch() * 0.5
      const spur = base.map((v, i) => v + split * (end[i] - v))
      grow(spur, bend + (branch() < 0.5 ? -1 : 1) * (0.7 + branch()), reach * 0.76 + 0.16, rise * (0.32 + branch() * 0.65), radius * 0.54, depth - 1)
    }
    const tall = height - forkAt + crown
    const elbow = [fork[0] + 0.14 * Math.cos(angle), forkAt + tall * 0.19, fork[2] + 0.14 * Math.sin(angle)]
    limb(batch, fork, elbow, girth * 0.85, girth * 0.6, tone)
    for (let i = 0; i < 5; i++) {
      const spread = i < 2 ? 0.46 + branch() * 0.22 : 0.13 + branch() * 0.28
      const rise = tall * (i < 2 ? 0.12 + branch() * 0.15 : 0.26 + branch() * 0.12)
      grow(i < 2 ? fork : elbow, angle + i * 2.4, crown * spread, rise, girth * (0.34 + branch() * 0.21), 3)
    }
    return
  }
  const branches = kind === 'acacia' ? 2 : 3
  const spread = crown * 0.5
  for (let i = 0; i < branches; i++) {
    const a = angle + (i * Math.PI * 2) / branches
    const tip = [x + Math.cos(a) * spread, height + crown * 0.1, z + Math.sin(a) * spread]
    limb(batch, fork, tip, girth * 0.62, girth * 0.28, i % 2 ? dark : tone, 4)
  }
  const palette = colors(batch,kind,seed)
  const flat = kind === 'acacia' ? 0.5 : 1
  batch.leaves(x, height + crown * 0.15, z, crown * 0.95, palette[0], random)
  for (let i = 0; i < 4; i++) {
    const a = angle + i * 1.7
    batch.leaves(
      x + Math.cos(a) * crown * 0.7,
      height + crown * (0.1 + i * 0.16 * flat),
      z + Math.sin(a) * crown * 0.7,
      crown * (0.6 + random() * 0.24),
      palette[i < 2 ? 1 : 2],
      random,
    )
  }
  batch.leaves(x, height + crown * (0.2 + 0.75 * flat), z, crown * 0.8, palette[2], random)
}

export function drawTree(batch, { x, z, shape, onGrass }, random) {
  if(batch.season===2&&!['palm','quillay','conifer'].includes(shape.kind)){
    for(let i=0;i<16;i++){
      const a=i*2.4+shape.seed,r=.5+i*.094
      const u=x+Math.cos(a)*r,v=z+Math.sin(a)*r,h=(onGrass?.113:pavement)+.009
      batch.face([u,h,v],[u+.07,h,v+.11],[u+.14,h,v-.06],null,colors(batch,shape.kind,shape.seed)[i%3],1,1,true)
    }
  }
  if (!onGrass) batch.block(x, pavement, z, 1.1, 0.012, 1.1, 0x5e5140)
  if (shape.kind === 'palm') palm(batch, x, z, shape)
  else if (shape.kind === 'conifer') conifer(batch, x, z, shape)
  else if (shape.kind === 'poplar') poplar(batch, x, z, shape, random)
  else broadleaf(batch, x, z, shape, random)
}
