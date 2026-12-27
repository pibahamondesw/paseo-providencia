import { distance } from './rules.js'
import { lerp } from './drive.js'

const cell = 0.4
const margin = 6
const maxCells = 9000
const steps = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]]

function lineIsClear(a, b, isFree) {
  const count = Math.ceil(distance(a, b) / 0.2)
  for (let i = 1; i < count; i++) if (!isFree({ x: lerp(a.x, b.x, i / count), z: lerp(a.z, b.z, i / count) })) return false
  return true
}

function search(from, to, isFree) {
  const west = Math.min(from.x, to.x) - margin,
    north = Math.min(from.z, to.z) - margin
  const columns = Math.ceil((Math.max(from.x, to.x) + margin - west) / cell) + 1
  const rows = Math.ceil((Math.max(from.z, to.z) + margin - north) / cell) + 1
  if (columns * rows > maxCells) return
  const idOf = (p) => Math.round((p.x - west) / cell) + Math.round((p.z - north) / cell) * columns
  const spotOf = (id) => ({ x: west + (id % columns) * cell, z: north + Math.floor(id / columns) * cell })
  const start = idOf(from),
    goal = idOf(to)
  const cost = new Map([[start, 0]]),
    previous = new Map(),
    open = new Map([[start, distance(from, to)]]),
    known = new Map()
  const free = (id) => {
    if (!known.has(id)) known.set(id, id === goal || isFree(spotOf(id)))
    return known.get(id)
  }
  while (open.size) {
    let current, least = Infinity
    for (const [id, estimate] of open) if (estimate < least) [current, least] = [id, estimate]
    if (current === goal) {
      const path = [to]
      for (let id = previous.get(goal); id !== undefined && id !== start; id = previous.get(id)) path.unshift(spotOf(id))
      return [from, ...path]
    }
    open.delete(current)
    const column = current % columns, row = Math.floor(current / columns)
    for (const [i, j, length] of steps) {
      if (column + i < 0 || column + i >= columns || row + j < 0 || row + j >= rows) continue
      const next = current + i + j * columns
      if (!free(next) || (i && j && !(free(current + i) && free(current + j * columns)))) continue
      const total = cost.get(current) + length * cell
      if (total >= (cost.get(next) ?? Infinity)) continue
      cost.set(next, total)
      previous.set(next, current)
      open.set(next, total + distance(spotOf(next), to))
    }
  }
}

function straighten(path, isFree) {
  const result = [path[0]]
  for (let i = 0; i < path.length - 1; ) {
    let j = path.length - 1
    while (j > i + 1 && !lineIsClear(path[i], path[j], isFree)) j--
    result.push(path[(i = j)])
  }
  return result
}

export function roundCorners(path, radius = 0.75) {
  const result = [path[0]]
  for (let i = 1; i < path.length - 1; i++) {
    const [a, b, c] = path.slice(i - 1, i + 2)
    const before = distance(a, b), after = distance(b, c)
    const r = Math.min(radius, before / 2, after / 2)
    if (r < 0.05) continue
    const enter = { x: lerp(b.x, a.x, r / before), z: lerp(b.z, a.z, r / before) }
    const leave = { x: lerp(b.x, c.x, r / after), z: lerp(b.z, c.z, r / after) }
    for (let n = 0; n <= 6; n++) {
      const t = n / 6, u = 1 - t
      result.push({ x: u * u * enter.x + 2 * u * t * b.x + t * t * leave.x, z: u * u * enter.z + 2 * u * t * b.z + t * t * leave.z })
    }
  }
  result.push(path.at(-1))
  return result
}

export function findFootpath(from, to, isFree) {
  if (lineIsClear(from, to, isFree)) return [from, to]
  const path = search(from, to, isFree)
  return path && straighten(path, isFree)
}

export function measuredPath(points) {
  const legs = [0]
  for (let i = 1; i < points.length; i++) legs.push(legs[i - 1] + distance(points[i - 1], points[i]))
  const length = legs.at(-1)
  const at = (travelled) => {
    let i = 1
    while (i < points.length - 1 && travelled > legs[i]) i++
    const f = Math.min(1, Math.max(0, (travelled - legs[i - 1]) / (legs[i] - legs[i - 1] || 1)))
    return { x: lerp(points[i - 1].x, points[i].x, f), z: lerp(points[i - 1].z, points[i].z, f) }
  }
  const heading = (travelled) => {
    const from = at(Math.max(0, travelled - 0.4)), to = at(Math.min(length, travelled + 0.4))
    return Math.atan2(to.x - from.x, from.z - to.z)
  }
  return { points, legs, length, at, heading }
}
