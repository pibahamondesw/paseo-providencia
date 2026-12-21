import { clamp } from './drive.js'
import { across, along } from './rules.js'
import { gapAhead } from './impact.js'

const sidewalkOffset = 0.8
const sidewalkPace = 3.6
const crowdReach = 22

const lanesOf = (s) => (s.oneWay ? s.lanes : Math.floor(s.lanes / 2))

export function curbsideLane(s) {
  return -0.5 - sidewalkOffset / s.laneWidth
}

export function onSidewalk(a) {
  return !!a.delivery && a.lane < -0.5 - 0.3 / a.edge.s.laneWidth
}

function slowAhead(a, vehicles) {
  return vehicles.find(
    (b) => b !== a && !b.walk && b.speed < a.speed + 0.5 && b.speed < 5 && gapAhead(a, b) < 13,
  )
}

function sidewalkCrowded(a, people) {
  const side = Math.sign(across(a.edge, a)) || 1
  return people.some(
    (p) =>
      !p.hidden &&
      Math.abs(p.x - a.x) < crowdReach &&
      Math.abs(p.z - a.z) < crowdReach &&
      Math.sign(across(a.edge, p)) === side &&
      along(a, p) > -3,
  )
}

function chooseGap(a, vehicles, people) {
  const s = a.edge.s
  const lanes = lanesOf(s)
  const slow = slowAhead(a, vehicles)
  const home = clamp(Math.round(a.lane), 0, lanes - 1)
  if (!slow) return home
  if (lanes >= 2) return home + (home + 0.5 <= lanes - 1 ? 0.5 : -0.5)
  if (slow.speed < 1 && a.edge.length - a.t > 25 && !sidewalkCrowded(a, people)) return curbsideLane(s)
  return -0.42
}

export function courier(a, vehicles, people, time, dt) {
  if (!a.delivery || !a.edge || a.turn) return
  if (time >= (a.nextMove ?? 0)) {
    const goal = chooseGap(a, vehicles, people)
    if (goal !== a.aim) {
      a.aim = goal
      a.nextMove = time + 2.5
    }
  }
  if (onSidewalk(a) && (sidewalkCrowded(a, people) || a.edge.length - a.t < 12)) a.aim = 0
  a.roadCruise ??= a.cruise
  a.cruise = onSidewalk(a) ? sidewalkPace : a.roadCruise
  const shift = clamp(a.aim - a.lane, -dt * 0.9, dt * 0.9)
  a.lane += shift
  a.lean = a.lean + ((shift / dt) * 0.29 - a.lean) * Math.min(1, dt * 6)
}
