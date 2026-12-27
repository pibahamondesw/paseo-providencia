import { across, along } from './rules.js'

const halfLength = (a) => (a.bus ? 5.5 : a.walk ? 0.3 : a.motorcycle || a.bike ? 1.07 : 2.15)
const fraction = (value) => value - Math.floor(value)
const turnOf = (edge, next) => edge.dx * next.dz - edge.dz * next.dx

export function chooseContinuation(edge, actor) {
  if (edge.forks) return edge.forks[actor.lane < 0.5 ? 0 : 1]
  const { options } = edge
  if (edge.leftTurn && !actor.bike && actor.lane >= (edge.s.oneWay ? edge.s.lanes : edge.s.lanes / 2) - 1.5) return edge.leftTurn
  if (!options || options.length < 2 || actor.bus || actor.seed === undefined) return edge.next
  const { lanes, oneWay } = edge.s
  const innermost = (oneWay ? lanes : Math.floor(lanes / 2)) - 1
  const whim = fraction(actor.seed * 7.317 + edge.x * 0.137 + edge.z * 0.071)
  const primaryTurn = turnOf(edge, edge.next)
  const wrongLane = primaryTurn > 0.4 ? actor.lane >= 0.5 : primaryTurn < -0.4 && actor.lane < innermost - 0.5
  if (whim < 0.68 && !wrongLane) return edge.next
  const turns = options.filter((next) => {
    if (next === edge.next) return false
    const turn = turnOf(edge, next)
    if (Math.abs(turn) <= 0.4) return wrongLane
    if (turn > 0.4) return actor.lane < 0.5
    return !actor.bike && actor.lane >= innermost - 0.5
  })
  return turns.length ? turns[Math.floor(whim * 97) % turns.length] : edge.next
}

function crossingWidth(junction, edge) {
  let width = 0
  for (const other of junction.approaches)
    if (Math.abs(other.dx * edge.dx + other.dz * edge.dz) < 0.82) width = Math.max(width, other.s.width)
  return width
}

function distanceToStopLine(a, junction, mark, clearance) {
  if (mark && mark.type !== 'bump' && junction.members.has(mark.center)) return clearance
  return a.edge.length - a.t - crossingWidth(junction, a.edge) - 2.2 - halfLength(a)
}

function routeThrough(a, junction) {
  const inside = []
  let exit = chooseContinuation(a.edge, a)
  while (exit && junction.members.has(exit.to) && inside.length < 6) {
    inside.push(exit)
    exit = chooseContinuation(exit, a)
  }
  return { inside, exit }
}

function exitIsFull(a, junction, byEdge) {
  const { inside, exit } = routeThrough(a, junction)
  for (const edge of inside) if (byEdge.get(edge)?.some((b) => b !== a && b.speed < 1.2)) return true
  if (!exit) return false
  const cleared = crossingWidth(junction, exit) + 1.5
  const needed = cleared + 2 * halfLength(a) + 1
  return !!byEdge
    .get(exit)
    ?.some((b) => b !== a && b.speed < 2 && b.t - halfLength(b) < needed && Math.abs(b.lane - a.lane) < 0.75)
}

function givesWay(a, b) {
  const lanesA = a.edge.s.lanes,
    lanesB = b.edge.s.lanes
  if (lanesA !== lanesB) return lanesB > lanesA
  return across(a, b) > 0
}

function crossTrafficHasPriority(a, junction, vehicles) {
  const centre = a.edge.to
  return vehicles.some((b) => {
    if (b === a || !b.edge || b.bike || !junction.members.has(b.edge.to)) return false
    if (Math.abs(a.dx * b.dx + a.dz * b.dz) > 0.8) return false
    const arriving = along(b, centre)
    return (
      arriving > -1 &&
      arriving < 3 + b.speed * 1.6 &&
      Math.abs(across(b, centre)) < a.edge.s.width + 1.5 &&
      (givesWay(a, b) || arriving < 4)
    )
  })
}

export function junctionGap(a, { mark, clearance, byEdge, vehicles, dt }) {
  const junction = a.edge.to.junction
  if (!junction) return Infinity
  const gap = distanceToStopLine(a, junction, mark, clearance)
  if (gap < -0.3 || gap > 3 + a.speed ** 2 / 4.5) {
    a.yielding = 0
    return Infinity
  }
  if (!(a.mood?.blocks && mark?.type==='light' && a.green) && exitIsFull(a, junction, byEdge)) return Math.max(0, gap)
  const controlled =
    mark && mark.type !== 'bump' && mark.type !== 'cross' && junction.members.has(mark.center)
  if (controlled || (a.yielding ?? 0) > 4) return Infinity
  if (!crossTrafficHasPriority(a, junction, vehicles)) return Infinity
  if (a.speed < 0.3) a.yielding = (a.yielding ?? 0) + dt
  return Math.max(0, gap)
}

export function indexByEdge(vehicles) {
  const byEdge = new Map()
  for (const a of vehicles) {
    if (!a.edge) continue
    const list = byEdge.get(a.edge)
    if (list) list.push(a)
    else byEdge.set(a.edge, [a])
  }
  return byEdge
}
