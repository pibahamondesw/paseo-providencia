import { pavement } from './terrain.js'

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

function limb(batch, [ax, ay, az], [bx, by, bz], bottom, top, color, sides = 5) {
  const ring = (x, y, z, radius) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2
      return [x + Math.sin(a) * radius, y, z + Math.cos(a) * radius]
    })
  const low = ring(ax, ay, az, bottom),
    high = ring(bx, by, bz, top)
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides
    batch.face(low[i], low[j], high[j], high[i], color)
  }
}

function palm(batch, x, z, { height, crown, girth, seed }) {
  const lean = (fraction(seed * 5.1) - 0.5) * 0.7
  const middle = [x + lean * 0.3, height * 0.5, z],
    top = [x + lean, height, z]
  limb(batch, [x, 0, z], middle, girth * 1.5, girth, 0x8c7459)
  limb(batch, middle, top, girth, girth * 0.75, 0x9c8466)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + seed
    const at = (d, y, side) => [top[0] + Math.cos(a + side) * d, height + y, z + Math.sin(a + side) * d]
    const color = i % 2 ? 0x4c8a4a : 0x66a04f
    batch.face(at(0.08, 0.05, 0), at(crown * 0.55, 0.5, 0.2), at(crown * 0.55, 0.5, -0.2), null, color)
    batch.face(at(crown * 0.55, 0.5, 0.2), at(crown, -0.35, 0), at(crown * 0.55, 0.5, -0.2), null, color)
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
  const branches = kind === 'acacia' ? 2 : 3
  const spread = crown * 0.5
  for (let i = 0; i < branches; i++) {
    const a = angle + (i * Math.PI * 2) / branches
    const tip = [x + Math.cos(a) * spread, height + crown * 0.1, z + Math.sin(a) * spread]
    limb(batch, fork, tip, girth * 0.62, girth * 0.28, i % 2 ? dark : tone, 4)
  }
  const palette = colors(batch,kind,seed)
  if(batch.season===3&&kind!=='quillay'&&seed%1<.72){
    for(let i=0;i<7;i++){
      const a=angle+i*2.4
      const start=[x+Math.cos(a)*spread*.33,height*.76,z+Math.sin(a)*spread*.33]
      limb(batch,fork,start,girth*.42,girth*.3,dark,4)
      limb(batch,start,[x+Math.cos(a)*spread*1.5,height+crown*.8,z+Math.sin(a)*spread*1.5],girth*.32,.012,tone,4)
    }
    return
  }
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
  if(batch.season===2&&shape.kind!=='palm'&&shape.kind!=='quillay'){
    for(let i=0;i<16;i++){
      const a=i*2.4+shape.seed,r=.5+i*.094
      const u=x+Math.cos(a)*r,v=z+Math.sin(a)*r,h=(onGrass?.113:pavement)+.009
      batch.face([u,h,v],[u+.07,h,v+.11],[u+.14,h,v-.06],null,colors(batch,shape.kind,shape.seed)[i%3],1,1,true)
    }
  }
  if (!onGrass) batch.block(x, pavement, z, 1.15, 0.05, 1.15, 0x7d6b52)
  if (shape.kind === 'palm') palm(batch, x, z, shape)
  else if (shape.kind === 'poplar') poplar(batch, x, z, shape, random)
  else broadleaf(batch, x, z, shape, random)
}
