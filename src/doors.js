export const doorColors = [0x5b3a28, 0x2f4238, 0x6d2b27, 0x27323c, 0x7a5233, 0x1f2224]
export const alloy = 0x3b3f43
export const doorHigh = 2.2

export function doorLook(door, sign = null) {
  const base = door.building?.finish ? 0.24 : 0.02
  if (door.building?.civic?.[0]) return { out: 0.24, tone: alloy, glass: true }
  if (sign) return sign.kind === 6 || sign.kind === 7 || sign.kind === 4 ? { out: 0.6, tone: alloy, glass: true } : { out: 0.24, tone: alloy, glass: true }
  if ((door.building?.height ?? 0) > 11) return { out: base + 0.06, tone: alloy, glass: true, cell: 'lobby' }
  const cell = ['wooden', 'panel', 'wooden', 'grille'][Math.floor(door.seed * 37) % 4]
  return { out: base + 0.06, tone: doorColors[Math.floor(door.seed * doorColors.length)], glass: false, cell }
}

