import {roadside,rush} from './roadside.js'
import { streetLife } from './streetLife.js'
import { stopDistance, trafficLane } from './transit.js'
import { angle, clamp, key, lerp, randomSource } from './drive.js'
import { across, along, distance, leftTurnLane, nextControl, overBump, phase, point, sameCrossing } from './rules.js'

import { afterImpact, collision, gapAhead, hitSolids, knockOver, overlaps, tumble } from './impact.js'
import { stroll, walkAcross } from './people.js'
import { crowd } from './crowd.js'
import { clearways } from './clearway.js'
import { keepApart, keepOffDogs, keepOffSolids } from './elbow-room.js'
import { ponchoGame } from './poncho.js'
import { forecourts } from './refuel.js'
import { courier, onSidewalk } from './couriers.js'
import { garages } from './garages.js'
import { chooseContinuation, indexByEdge, junctionGap } from './junctions.js'
import { hornSection, playerObstruction } from './horns.js'
import { patrols, surprises } from './hazards.js'

function lane(edge, actor, index = actor.lane) {
  const { lanes, width, oneWay, laneWidth } = edge.s
  if (actor.bike) return width - 0.62 - (actor.passing?index*laneWidth:0)
  const count = oneWay ? lanes : Math.floor(lanes / 2)
  const limit = actor.passing && !oneWay ? count : count - 1
  return width - laneWidth * (0.5 + Math.min(limit, index))
}

function entryOffset(edge, next, actor) {
  const turn = edge.dx * next.dz - edge.dz * next.dx
  const margin = actor.bike ? 0.62 : actor.motorcycle ? 0.65 : 1.05
  const limit = edge.s.width - margin
  const offset = clamp(lane(next, actor), -limit, limit)
  return offset * turn > edge.length * 0.8 ? (edge.length * 0.8) / turn : offset
}

function turnPath(edge, next, actor) {
  const cos = edge.dx * next.dx + edge.dz * next.dz
  if (cos >= Math.cos(0.5)) return
  const sin = edge.dx * next.dz - edge.dz * next.dx
  const shift = sin < 0 && !actor.bus ? lanesPerWay(next) - lanesPerWay(edge) : 0
  const index = trafficLane(next.s, actor, clamp(Math.round(actor.lane) + shift, 0, lanesPerWay(next) - 1))
  const incoming = lane(edge, actor)
  const outgoing = lane(next, actor, index)
  const before = (outgoing - incoming * cos) / sin
  const after = (incoming - outgoing * cos) / sin
  const radius = edge.leftTurn === next ? 12 : actor.bus ? 7 : actor.bike ? 2 : 4.5
  const start = Math.min(edge.length / 2, Math.max(0, before) + radius)
  const end = Math.min(next.length / 2, Math.max(0, after) + radius)
  const from = point(edge, edge.length - start, incoming)
  const to = point(next, end, outgoing)
  const corner = point(edge, edge.length - Math.min(before, start), incoming)
  return { from, to, corner, start, end, index, side: Math.sign(sin) }
}

function onTurn({ from, to, corner, start, end }, t) {
  const u = (t + start) / (start + end)
  const v = 1 - u
  return {
    x: v * v * from.x + 2 * u * v * corner.x + u * u * to.x,
    z: v * v * from.z + 2 * u * v * corner.z + u * u * to.z,
  }
}

function enterEdge(edge, next, actor) {
  const turn = turnPath(edge, next, actor)
  if (turn) return { turn, entry: undefined, lane: turn.index, aim: turn.index }
  const entry = entryOffset(edge, next, actor)
  return { turn, entry: entry !== lane(next, actor) ? entry : undefined }
}

function lanePosition(edge, t, actor) {
  if (actor.turn && t < actor.turn.end) return onTurn(actor.turn, t)
  const target = lane(edge, actor)
  const offset =
    actor.entry === undefined
      ? target
      : lerp(actor.entry, target, clamp(t / Math.min(8, edge.length / 2), 0, 1))
  const p = point(edge, t, offset)
  const next = chooseContinuation(edge, actor)
  if (next) {
    const turn = turnPath(edge, next, actor)
    if (turn) return t < edge.length - turn.start ? p : onTurn(turn, t - edge.length)
    const end = point(next, 0, entryOffset(edge, next, actor))
    const corner = point(edge, edge.length, offset)
    const reach = Math.min(13, edge.length - (actor.turn?.end ?? 0))
    const mix = clamp(1 - (edge.length - t) / reach, 0, 1)
    p.x += (end.x - corner.x) * mix
    p.z += (end.z - corner.z) * mix
  }
  return p
}

function move(a, dt) {
  a.t += a.speed * dt
  a.rolled = (a.rolled ?? 0) + a.speed * dt
  const heading = a.yaw
  if (a.bike) a.spin = (a.spin || 0) + a.speed * dt * 1.51
  while (a.t >= a.edge.length) {
    a.t -= a.edge.length
    const next = chooseContinuation(a.edge, a)
    const { edge, entry, turn, lane, aim } = a
    a.trail = [...(a.trail ?? []), { edge, entry, turn, lane, aim }].slice(-3)
    if (next) Object.assign(a, enterEdge(edge, next, a))
    a.edge = next
    if (!a.edge) return
  }
  Object.assign(a, lanePosition(a.edge, a.t, a))
  const aim = lanePosition(a.edge, a.t + 0.2, a)
  const tangent = Math.atan2(a.edge.dx, -a.edge.dz)
  const yaw = Math.atan2(aim.x - a.x, a.z - aim.z) - (a.sway || 0)
  a.yaw = tangent + clamp(angle(a.yaw + angle(yaw - a.yaw) * (1 - Math.exp(-dt * 10)) - tangent), -1.1, 1.1)
  a.dx = Math.sin(a.yaw)
  a.dz = -Math.cos(a.yaw)
  const bend =
    a.speed > 0.4 ? clamp((angle(a.yaw - heading) / (a.speed * dt)) * 2.6, -0.55, 0.55) : (a.wheelAngle ?? 0)
  a.wheelAngle = lerp(a.wheelAngle ?? 0, bend, 1 - Math.exp(-dt * 7))
}

function mustWait(actor, m, d, state, dt, vehicles) {
  if (m.type === 'light') {
    return state === 'red' || (state === 'yellow' && !actor.reckless && d > actor.speed ** 2 / 10)
  }
  if (m.type !== 'stop' && m.type !== 'yield') return false
  if (actor.last !== m) {
    actor.last = m
    actor.wait = actor.waited = 0
  }
  const impatience = Math.min(1, Math.max(0, (actor.waited ?? 0) - 8) / 6)
  if (d < 1 && actor.speed < 0.25) actor.waited = (actor.waited ?? 0) + dt
  if (m.type === 'stop' && actor.wait < 1.15) {
    if (d < 0.45 && actor.speed < 0.25) actor.wait += dt
    return true
  }
  return vehicles.some(
    (b) =>
      b !== actor &&
      Math.abs(b.dx * m.dx + b.dz * m.dz) < 0.8 &&
      Math.abs(across(b, m.center)) < m.width + 2 &&
      along(b, m.center) > -2 &&
      along(b, m.center) < 3 + b.speed * (1.65 - 0.75 * impatience),
  )
}

function weave(a, player, time, dt) {
  const lanes = a.edge.s.oneWay ? a.edge.s.lanes : Math.floor(a.edge.s.lanes / 2)
  const lead = along(player, a)
  if (
    time >= a.nextMove &&
    a.speed > 3 &&
    lanes >= 2 &&
    lead > 9 &&
    lead < 43 &&
    a.dx * player.dx + a.dz * player.dz > 0.8 &&
    Math.abs(across(player, a)) < 7
  ) {
    const side = across(player, a) > 0 ? 1 : -1
    a.aim = clamp(a.lane + side * 1.1, 0, lanes - 1)
    a.nextMove = time + 4.5
  }
  if (a.aim !== a.lane && !readyToShift(a, a.aim, dt, 4)) return
  const shift = clamp(a.aim - a.lane, -dt * 0.81, dt * 0.81)
  a.lane += shift
  a.lean = lerp(a.lean, (shift / dt) * 0.29, Math.min(1, dt * 6))
}

function positionAhead(a, reach) {
  let { edge } = a
  let t = a.t + reach
  let lead = a
  while (t > edge.length) {
    const next = chooseContinuation(edge, lead)
    if (!next) break
    lead = { ...lead, ...enterEdge(edge, next, lead) }
    t -= edge.length
    edge = next
  }
  return lanePosition(edge, t, lead)
}

function mergesInFrontOf(a, b, clearance) {
  if (b.bike || a.bike || !b.edge || b === a) return false
  const t = along(a, b)
  if (t < -6 || t > 6 || Math.abs(across(a, b)) > 6 || a.dx * b.dx + a.dz * b.dz < 0.3) return false
  const reach = 7
  const mine = a.ahead,
    other = (b.ahead ??= positionAhead(b, reach))
  if (distance(mine, other) > clearance) return false
  const lead = t - along(b, a)
  return Math.abs(lead) > 0.8 ? lead > 0 : (b.seed ?? 0) > (a.seed ?? 0)
}

function isDeadlocked(a) {
  let b = a.blockedBy
  for (let i = 0; i < 6 && b; i++) {
    if (b === a) return true
    b = b.speed < 0.1 ? b.blockedBy : null
  }
  return false
}

function breakDeadlock(a, dt) {
  const b = a.blockedBy
  a.locked = a.speed < 0.1 && b?.edge && !b.incident && isDeadlocked(a) ? (a.locked || 0) + dt : 0
  if (a.locked > 2) a.inching = b
}

const clashOf = (a, vehicles, isHarmless = () => false) =>
  vehicles.find(
    (b) =>
      b !== a &&
      Math.abs(a.x - b.x) < 11 &&
      Math.abs(a.z - b.z) < 11 &&
      overlaps(a, b, a.separatingFrom === b ? 0.22 : 0) &&
      !isHarmless(b),
  )

const pullsAwayFrom = (a, before, b) =>
  along(a, b) < -1 && distance(a, b) > Math.hypot(before.x - b.x, before.z - b.z)

const poseOf = ({ x, z, yaw, dx, dz, edge, t, lane, aim, spin, entry, turn, trail }) => ({
  x,
  z,
  yaw,
  dx,
  dz,
  edge,
  t,
  lane,
  aim,
  spin,
  entry,
  turn,
  trail,
})

function returnToPreviousEdge(a) {
  const previous = a.trail.at(-1)
  Object.assign(a, previous, { t: a.t + previous.edge.length, trail: a.trail.slice(0, -1) })
}

function backUp(a, vehicles, dt) {
  const before = poseOf(a)
  a.speed = -0.9
  a.reversing -= 0.9 * dt
  const atEdgeStart = a.t <= 0.9 * dt
  if (atEdgeStart && a.trail?.length) returnToPreviousEdge(a)
  if (a.t > 0.9 * dt) move(a, dt)
  else a.reversing = 0
  if (clashOf(a, vehicles)) {
    Object.assign(a, before)
    a.reversing = 0
  }
  Object.assign(a, { speed: 0, brake: true })
  if (a.reversing <= 0) Object.assign(a, { reversing: 0, courtesy: 3 })
}

function settleClash(a, clash, before, dt) {
  a.blockedBy = clash
  a.wedged = (a.wedged || 0) + dt
  if (a.wedged > 1 && along(a, clash) < -1) a.separatingFrom = clash
  const besideStoppedPlayer = clash.player && clash.idle > 1
  if (a.wedged > (besideStoppedPlayer ? 0.6 : 2.5) && (clash.edge || besideStoppedPlayer) && !clash.incident) {
    a.reversing = 2.4
    a.wedged = 0
  }
  Object.assign(a, before, { speed: 0, brake: true })
  if (a.reckless) a.aim = before.lane
}

const lanesPerWay = ({ s }) => (s.oneWay ? s.lanes : Math.floor(s.lanes / 2))

export function temperament(a,level) {
  if(level>=6&&!a.bus&&!a.bike&&!a.motorcycle&&!a.fugitive){
    const profiles=[
      ['prudente',1.9,1.95,.65,7,.82,false],
      ['agresivo',4.5,.57,.14,1.4,1.18,true],
      ['distraído',2.3,1.1,2.45,6,.94,false],
      ['indeciso',1.65,1.7,1.35,8,.75,false],
      ['apurado',3.9,.79,.28,2,1.12,true]
    ]
    const [name,acceleration,headway,reaction,patience,pace,blocks]=profiles[Math.floor((a.seed??0)*7.53)%profiles.length]
    return {name,acceleration,headway,reaction,patience,pace,blocks}
  }
  const nerve = ((a.seed ?? 0) * 7.31) % 1
  return {
    acceleration: a.bus ? 1.7 : 2.1 + nerve * 1.2,
    headway: 1.25 - nerve * 0.55,
    reaction: 0.2 + (1 - nerve) * 0.75,
    patience: 2.2 + (1 - nerve) * 4.5,
  }
}

function makeWay(a, siren, dt) {
  const t = along(siren, a)
  const aligned = a.dx * siren.dx + a.dz * siren.dz > 0.4
  const called =
    siren.siren && t > -4 && t < 62 && Math.abs(across(siren, a)) < 11 && aligned && !a.passing && !a.fugitive
  if (called) a.homeLane ??= a.lane
  else if (a.homeLane === undefined) return false
  const goal = called ? -0.24 : a.homeLane
  if (goal !== a.lane && !readyToShift(a, goal, dt, 5)) return called
  const before = a.lane
  a.lane += clamp(goal - a.lane, -a.yieldRate, a.yieldRate)
  a.aim = a.lane
  a.sway = called || before !== a.lane ? clamp((goal - a.lane) * 0.8, -0.25, 0.25) : 0
  if (!called && Math.abs(a.lane - a.homeLane) < 0.02) {
    a.aim = a.lane = a.homeLane
    a.homeLane = undefined
    a.sway = 0
  }
  return called && Math.abs(goal - a.lane) < 0.3 ? 'aside' : called
}

function signalPlan(a, side, available = 40) {
  const random = (a.signalRandom ??= randomSource(Math.floor((a.seed ?? 0) * 1e6)))
  return { side: random() < 0.8 ? side : 0, lead: 2 + random() * (available - 2) }
}

function indicateShift(a, goal, remaining, available = 40) {
  if (a.lanePlan?.goal !== goal) {
    const plan = signalPlan(a, Math.sign(a.lane - goal), available)
    a.lanePlan = { ...plan, goal, travelled: 0, elapsed: 0 }
  }
  const plan = a.lanePlan
  a.laneSignal = remaining <= plan.lead ? plan.side : 0
  return plan
}

function readyToShift(a, goal, dt, available) {
  const plan = indicateShift(a, goal, 0, available)
  if (plan.travelled >= plan.lead || plan.elapsed >= 1) return true
  plan.travelled += a.speed * dt
  plan.elapsed += dt
  return false
}

function turnSignal(a) {
  if (a.bike) return 0
  if (a.laneSignal !== undefined) return a.laneSignal
  if (a.turn && a.t < a.turn.end) return a.turnPlan?.side ?? 0
  let edge = a.edge
  let d = edge.length - a.t
  while (d <= 40 + edge.length / 2) {
    const next = chooseContinuation(edge, a)
    if (!next) break
    const turn = turnPath(edge, next, a)
    if (turn) {
      if (a.turnPlan?.edge !== edge || a.turnPlan.next !== next)
        a.turnPlan = { edge, next, ...signalPlan(a, turn.side) }
      return d - turn.start <= a.turnPlan.lead ? a.turnPlan.side : 0
    }
    edge = next
    d += edge.length
  }
  a.turnPlan = null
  return 0
}

function choosePassingLane(a, obstacle, vehicles, nextMark) {
  const count = lanesPerWay(a.edge)
  const current = Math.round(a.lane)
  const room = along(a, obstacle) + (obstacle.roadside?10:17)
  if (a.edge.length - a.t < room || nextMark < room) return
  const double=obstacle.roadside&&obstacle.lanes>=3&&['school','double'].includes(obstacle.kind)
  const options = (double?[2]:[current+1,current-1]).filter(
    (lane) => lane >= 0 && (lane < count || (lane === count && !a.edge.s.oneWay && a.edge.s.lanes % 2 === 0)),
  )
  return options.find((lane) => {
    if (trafficLane(a.edge.s, a, lane) !== lane) return false
    const opposite = lane === count
    const shift = (current - lane) * a.edge.s.laneWidth
    return !vehicles.some((b) => {
      if (b === a) return false
      const t = along(a, b)
      if(double&&current===0&&!b.roadside&&Math.abs(across(a,b)+a.edge.s.laneWidth)<2&&t>-9&&t<13)return true
      return Math.abs(across(a, b) - shift) < 1.95 && t > (opposite ? -6 : -13) && t < (opposite ? 52 : room)
    })
  })
}

function overtake(a, obstacle, vehicles, nextMark, dt) {
  if (a.passing) {
    const { home } = a.passing
    const remaining = along(a.edge, a.passing.obstacle) - a.t + (a.passing.obstacle.roadside?(a.passing.obstacle.kind==='parking'?18:11):6.5)
    if (a.lane === a.aim || a.aim === home) {
      indicateShift(a, home, remaining)
      if (remaining <= 0 || distance(a, a.passing.obstacle) > 45) a.aim = home
    } else indicateShift(a, a.aim, 0)
    const reach = (dt * a.speed * 0.62) / a.edge.s.laneWidth
    const shift = clamp(a.aim - a.lane, -reach, reach)
    a.lane += shift
    a.sway = lerp(a.sway || 0, clamp((a.aim - a.lane) * 1.5, -0.45, 0.45), Math.min(1, dt * 5))
    if (a.aim === home && Math.abs(a.aim - a.lane) < 0.02) {
      a.lane = home
      a.passing = null
      a.sway = 0
    }
    return
  }
  if (!obstacle || a.homeLane !== undefined) return
  const lane = choosePassingLane(a, obstacle, vehicles, nextMark)
  if (lane === undefined) return
  const remaining = Math.max(0, gapAhead(a, obstacle) - 6.2)
  indicateShift(a, lane, remaining)
  if(obstacle.roadside){
    if(along(a,obstacle)>29||!readyToShift(a,lane,dt,7))return
  }else if (a.speed > 0.6 || a.held < 1.4) return
  a.passing = { obstacle, home: a.lane }
  a.aim = lane
}

function exitCrossingGap(a, mark) {
  if (!mark) return Infinity
  let d
  if (a.turn && a.t < 16 && a.edge.s === mark.s) d = along(a.edge, mark) - a.t
  else {
    const remaining = a.edge.length - a.t
    if (remaining >= 16) return Infinity
    const exit = chooseContinuation(a.edge, a)
    if (exit?.s !== mark.s || !turnPath(a.edge, exit, a)) return Infinity
    d = remaining + along(exit, mark)
  }
  const stop = d - (a.bus ? 8.1 : 4.9)
  return stop >= -0.25 ? stop : Infinity
}

const reachOf = (a) => (a.bus ? 5.5 : a.motorcycle || a.bike ? 0.96 : 2.15)

export function crossingGap(a, b) {
  const t = along(a, b)
  if (t <= 0 || t > 55) return Infinity
  const o = across(a, b)
  const path = a.bus ? 1.9 : 1.55
  const outside = Math.abs(o) - path
  if (outside > 0) {
    const approaching = -Math.sign(o) * b.speed * (b.dz * a.dx - b.dx * a.dz)
    if (approaching < 0.3) return Infinity
    const entersIn = outside / approaching,
      clearsIn = (Math.abs(o) + path) / approaching
    if (entersIn > 4.5) return Infinity
    if (a.speed > 1 && (t + reachOf(a)) / a.speed < entersIn - 0.6) return Infinity
    if (clearsIn + 1 < (t - reachOf(a)) / Math.max(a.speed, 4)) return Infinity
  }
  return Math.max(0, t - reachOf(a) - 2.2)
}

const gentleBraking = 2.6,
  fullBraking = 6
const brakingFor = (speed, distance, goal = 0) =>
  speed > goal ? (speed ** 2 - goal ** 2) / (2 * Math.max(0.1, distance)) : 0

function advance(a, vehicles, walkers, controls, time, dt, byEdge,level) {
  if (a.reversing > 0) return backUp(a, vehicles, dt)
  const before = poseOf(a)
  if(!a.mood||a.advanced!==(level>=6)){
    a.mood=temperament(a,level)
    a.advanced=level>=6
  }
  const mood=a.mood
  a.laneSignal = undefined
  if (a.reckless && a.homeLane === undefined && !vehicles[0].siren) weave(a, vehicles[0], time, dt)
  a.yieldRate = dt * Math.min(0.75, 0.12 + a.speed * 0.16)
  const yielding = !a.bike && vehicles[0].player && makeWay(a, vehicles[0], dt)
  if ((a.edge.s.busMask || a.changingLane) && !a.passing && a.homeLane === undefined && !a.reckless && !a.bike && !a.fugitive) {
    const target = trafficLane(a.edge.s, a, clamp(Math.round(a.aim ?? a.lane), 0, lanesPerWay(a.edge) - 1))
    if (target !== a.lane && readyToShift(a, target, dt, 5)) {
      a.aim = target
      const offset = (a.lane - target) * a.edge.s.laneWidth
      if (!vehicles.some((b) => b !== a && Math.abs(across(a, b) - offset) < 2 && Math.abs(along(a, b)) < (a.bus || b.bus ? 10 : 6)))
        a.lane += clamp(target - a.lane, -a.yieldRate, a.yieldRate)
    }
    a.changingLane = target !== a.lane
  }
  const { mark, distance: d } = nextControl(a, controls)
  const light = mark?.type === 'light' ? phase(mark, time, followsArrow(mark, a)) : null
  a.green = light === 'green'
  const clearance = d - (a.bus ? 8.1 : a.motorcycle || a.bike ? 3.6 : 4.9)
  let gap = a.edge.next ? Infinity : Math.max(0, a.edge.length - a.t - (a.bus ? 5.4 : 2.3))
  let target = a.fugitive ? a.cruise : Math.min(a.cruise, a.edge.s.limit / 3.6)
  target*=mood.pace??1
  if (yielding) target = Math.min(target, yielding === 'aside' ? 1.6 : 4)
  let blocker,
    nearest = 38,
    waitsForSignal = false,
    urgency = 0
  if (mark && clearance >= -0.25 && !a.fugitive) {
    if (mark.type === 'bump') target = Math.min(target, 4.2 + Math.max(0, clearance) * 0.28)
    else if (mustWait(a, mark, clearance, light, dt, vehicles)) {
      gap = clearance
      waitsForSignal = clearance < 30
    }
  }
  if (!a.passing && !a.fugitive)
    gap = Math.min(gap, junctionGap(a, { mark, clearance, byEdge, vehicles, dt }))
  if (a.bus) gap = Math.min(gap, stopDistance(a, dt))
  const agile = !a.bus && !a.bike && !a.motorcycle
  a.ahead = positionAhead(a, 7)
  if (a.inching && distance(a, a.inching) > 8) a.inching = null
  if (a.separatingFrom && distance(a, a.separatingFrom) > 8) a.separatingFrom = null
  a.blockedBy = null
  for (const b of vehicles) {
    if (a === b || Math.abs(a.x - b.x) > 46 || Math.abs(a.z - b.z) > 46) continue
    if (a.inching === b) {
      a.blockedBy = b
      target = Math.min(target, 1.5)
      continue
    }
    if (!a.passing && mergesInFrontOf(a, b, 2.3)) target = Math.min(target, Math.max(0, b.speed - 1))
    const space = gapAhead(a, b)
    if (space === Infinity) continue
    const stranded = b.roadside || b.incident || (b.player && b.idle > 6 && !waitsForSignal)
    if (space < nearest && !waitsForSignal && (stranded || b.player)) {
      nearest = space
      blocker = b
    }
    const following = a.dx * b.dx + a.dz * b.dz > 0.8
    if (space < 1.8 && !a.blockedBy) a.blockedBy = b
    const berth = a.passing ? 0.9 : b.roadside||stranded && agile ? 6.2 : 1.5
    const safe = Math.max(0, space - berth)
    if (following && !stranded) {
      target = Math.min(target, Math.sqrt(b.speed ** 2 + 5 * safe), safe / mood.headway)
      urgency = Math.max(urgency, brakingFor(a.speed, safe + 0.8, b.speed))
      if (safe < 0.2) gap = Math.min(gap, safe)
    } else gap = Math.min(gap, safe)
  }
  for (const b of walkers) {
    if (!b.crossing && !b.incident && !b.ball) continue
    gap = Math.min(gap, gapAhead(a, b) - 1)
    if (!b.incident) target = Math.min(target, Math.sqrt(5 * crossingGap(a, b)))
    if (sameCrossing(mark, b.mark) && clearance >= 0) gap = Math.min(gap, clearance)
    gap = Math.min(gap, exitCrossingGap(a, b.mark))
  }
  if (a.passing) target = Math.min(target, 5)
  target = Math.min(target, Math.sqrt(5 * Math.max(0, gap)))
  a.ready = target > 0.5 ? (a.speed < 0.1 ? (a.ready || 0) + dt : mood.reaction) : 0
  a.courtesy = Math.max(0, (a.courtesy ?? 0) - dt)
  if (a.ready < mood.reaction || a.courtesy) target = 0
  a.brake = target < a.speed - 0.1 || target < 0.2
  urgency = Math.max(urgency, brakingFor(a.speed, gap))
  const braking = clamp(urgency * 1.12, gentleBraking, fullBraking)
  a.speed = clamp(
    a.speed + clamp(target - a.speed, -braking * dt, mood.acceleration * dt),
    0,
    Math.max(0, gap) / dt,
  )
  a.held = a.speed < 0.6 && nearest < 12 ? (a.held || 0) + dt : 0
  if(agile||a.passing||blocker?.roadside) overtake(a, blocker?.roadside||blocker?.incident || blocker?.idle > 6 ? blocker : null, vehicles, d, dt)
  breakDeadlock(a, dt)
  if (!a.passing && (a.laneSignal === undefined || a.lanePlan?.goal === a.lane)) a.lanePlan = null
  const signal = turnSignal(a)
  if (signal !== a.signal) a.signalSince = time
  a.signal = signal
  move(a, dt)
  if (!a.edge) return
  const clash = clashOf(a, vehicles, (b) => pullsAwayFrom(a, before, b))
  if (clash) settleClash(a, clash, before, dt)
  else if (a.speed > 0.3) a.wedged = 0
}

const followsArrow = (mark, a) =>
  leftTurnLane(mark, a) && (mark.leftTurn === 'exclusive' || chooseContinuation(a.edge, a) === mark.turning.to)

function neighbours(people) {
  const reach = 8
  const cellOf = (x, z) => Math.floor(x / reach) * 100003 + Math.floor(z / reach)
  const cells = Map.groupBy(people, (p) => cellOf(p.x, p.z))
  return ({ x, z }) => {
    const close = []
    for (const i of [-reach, 0, reach])
      for (const j of [-reach, 0, reach]) close.push(...(cells.get(cellOf(x + i, z + j)) ?? []))
    return close
  }
}

export function traffic(network, rules, playgrounds, car, places = null) {
  const ways = places && clearways(places)
  const street=roadside(network,rules,places,car,ways)
  const patrolSpots = patrols(rules.routes, network, places)
  const police = [...patrolSpots]
  const residents = crowd(network, places, rules.stops, playgrounds)
  const parking = places && garages(places, rules)
  const sounds = [],
    toppled = new Set()
  const horns = hornSection(sounds)
  const poncho = ponchoGame(car, sounds)
  const forecourt = forecourts(places?.stations ?? [], car)
  car.player = true
  const withinReach = (s) => {
    const reach = Math.min(75, Math.max(29, car.speed * 3.25 + 10))
    return (p) => {
      const ahead = along(car, p)
      return (
        ahead > reach - 12 && ahead < reach + 12 && Math.abs(along(s, p) - s.length / 2) < s.length / 2 - 3
      )
    }
  }
  const recruit = places && {
    findChild(s) {
      const fits = withinReach(s)
      const playing = people.filter(
        (p) =>
          p.playsBall && !p.crossed && !p.leap && !p.fleeing && Math.abs(Math.abs(across(s, p)) - s.width - 1) < 1.4,
      )
      return playing.find(fits) ?? (playing.some((p) => along(car, p) > 0 && distance(p, car) < 110) ? 'ahead' : null)
    },
    find(s, prefersBike) {
      const fits = withinReach(s)
      const cyclist = prefersBike && !s.oneWay && cars.find((a) => a.bike && a.edge.s === s && fits(a))
      return (
        cyclist ||
        people.find(
          (p) =>
            p.sidewalk &&
            !p.mark &&
            !p.group &&
            !p.hidden &&
            !p.leap &&
            !p.dog &&
            !p.child &&
            fits(p) &&
            Math.abs(Math.abs(across(s, p)) - s.width - 0.98) < 0.5,
        )
      )
    },
    take(actor) {
      const group = actor.bike ? cars : people
      group.splice(group.indexOf(actor), 1)
      if (actor.bike) {
        actor.street = actor.edge.s
        actor.edge = undefined
      } else residents.remove(actor)
    },
    release(actor) {
      const { s } = network.nearest(actor.x, actor.z)
      if (!actor.bike) {
        people.push(residents.settle(actor, s))
        return
      }
      const edge = rules.routes.find((e) => e.s === s && across(e, actor) > 0 && !e.deadEnd)
      if (!edge) return
      const t = clamp(along(edge, actor), 1, edge.length - 1)
      cars.push({
        bike: true,
        seed: actor.seed,
        spin: actor.spin,
        cruise: 4.6,
        speed: 2,
        lane: 0,
        aim: 0,
        lean: 0,
        nextMove: 0,
        born: -10,
        edge,
        t,
        entry: across(edge, actor),
        x: actor.x,
        z: actor.z,
        yaw: actor.yaw,
        dx: edge.dx,
        dz: edge.dz,
      })
    },
  }
  const life = streetLife(network, car)
  const risks = surprises(network, playgrounds, car, recruit)
  let random,
    level = 0
  const density = () => Math.min(level, 4)
  const guests = []
  const incidents = [],
    cars = [],
    people = [],
    games = []
  let night = false,
    time = 0,
    sector,
    controls,
    refill = 0,
    patrol,
    obstacles = []
  function addCar(edge, t, lane, kind, initial = true) {
    if (!edge.next || edge.deadEnd || cars.length >= [22, 38, 55, 72, 92][density()]+Math.round(22*peak(edge)) || t > edge.length)
      return
    const bus = kind === 'bus'
    const bike = kind === 'bike' || kind === 'scooter',
      motorcycle = kind === 'motorcycle' || kind === 'delivery'
    const yaw = Math.atan2(edge.dx, -edge.dz)
    const a = {
      edge,
      t,
      lane,
      bike,
      bus,
      motorcycle,
      delivery: kind === 'delivery',
      scooter: kind === 'scooter',
      born: initial ? -10 : time,
      aim: lane,
      lean: 0,
      nextMove: time + 1.2,
      yaw,
      dx: edge.dx,
      dz: edge.dz,
      seed: random() * 100,
      cruise: bus ? 10.5 : motorcycle ? 13 + random() * 3 : kind === 'scooter' ? 5.2 + random() * 1.3 : bike ? 4 + random() * 1.8 : 8.5 + random() * 5,
    }
    a.aim = a.lane = trafficLane(edge.s, a, lane)
    Object.assign(a, lanePosition(edge, t, a))
    if (
      distance(a, car) < (initial ? (bus ? 10 : 6) : 151) ||
      [...street.cars,...street.works,...police].some(b=>distance(a,b)<(bus?11:8)&&Math.abs(across(a,b))<2.6)||
      cars.some((b) => distance(a, b) < (a.bus || b.bus ? 9 : 5.7)) ||
      people.some((p) => p.crossing && distance(a, p) < (bus ? 6 : 3.2))
    )
      return
    if (
      !bike &&
      !motorcycle &&
      cars.some(
        (b) =>
          !b.motorcycle &&
          !b.bike &&
          distance(a, b) < 30 &&
          Math.floor(b.seed) % 8 === Math.floor(a.seed) % 8,
      )
    )
      a.seed += a.edge.s.busMask ? 6 : 1
    const { mark, distance: d } = nextControl(a, controls)
    if (mark && d < (bus ? 8.1 : 5)) return
    if (
      controls.some((m) => m.type !== 'bump' && distance(a, m.center) < Math.max(bus ? 10 : 6, m.width + 1))
    )
      return
    a.speed = mark && d < 18 ? 0 : a.cruise * 0.7
    cars.push(a)
  }
  function peak(edge){
    return night?0:rush(world.weather?.hour,edge,level>=5?places?.schools:null)
  }
  function populate(initial) {
    const volume = density()
    const buses = cars.filter((a) => a.bus)
    for (const stop of rules.stops ?? []) {
      if (buses.length >= 2 + volume) break
      const d = distance(stop, car)
      if (initial ? d > 175 : d < 145 || d > 205) continue
      if (buses.some((a) => distance(a, stop) < 90)) continue
      const t = Math.max(3, stop.t - 13)
      const before = cars.length
      addCar(stop.edge, t, 0, 'bus', initial)
      if (cars.length > before) buses.push(cars.at(-1))
    }
    for (const edge of rules.routes) {
      if (edge.length < 12 || !edge.s.name) continue
      const center = point(edge, edge.length / 2)
      const d = distance(center, car)
      if (initial ? d > 156 : d < 140 || d > 183 || random() > 0.46) continue
      const surge=peak(edge)
      const count = Math.ceil(edge.length*(1+.65*surge) / (67 - 11 * volume))
      for (let i = 0; i < count; i++) {
        const t = ((i + 0.2 + 0.6 * random()) * edge.length) / count
        if (random() < 0.095 + volume * 0.034) addCar(edge, t, 0, 'motorcycle', initial)
        else if (random() < 0.26 + volume * 0.16 +surge*.29)
          addCar(edge, t, Math.floor(random() * lanesPerWay(edge)), null, initial)
        if (random() < 0.11 + volume * 0.05) addCar(edge, t, 0, 'bike', initial)
        if (level >= 5 && random() < 0.05 + volume * 0.02) addCar(edge, t, 0, 'delivery', initial)
        if (level >= 5 && random() < 0.045) addCar(edge, t, 0, 'scooter', initial)
      }
    }
  }
  function refresh() {
    sector = key(car.x, car.z)
    controls = rules.nearby(car)
    people.length = games.length = 0
    const cells = []
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cells.push(sector + i * 1000 + j)
    people.push(...residents.around(car, cells, controls, time, night ? 22 : world.weather?.hour))
    parking?.refresh(car, cells)
    for (const [x, z] of playgrounds)
      if (distance(car, { x, z }) < 320) games.push({ x, z, seed: Math.abs(x + z) })
  }
  function reset(difficulty = 0, racing = false) {
    night = racing
    level = difficulty
    street.reset()
    life.reset()
    risks.reset()
    residents.reset()
    parking?.reset()
    guests.length = 0
    police.splice(0, police.length, ...patrolSpots.map((spot) => ({ ...spot })))
    for (const prop of toppled) Object.assign(prop, prop.home, { knock: null })
    toppled.clear()
    sounds.length = 0
    horns.reset()
    poncho.reset()
    forecourt.reset()
    car.idle = 0
    random = randomSource(6389)
    time = night ? 7 : 0
    refill = time + 2.5
    people.length = 0
    cars.length = incidents.length = 0
    refresh()
    street.update(time,level,night?22:world.weather?.hour,[car],0,world.goal)
    const edge = rules.routes.find((e) => e.s === network.nearest(car.x, car.z).s && e.sign === 1)
    if (edge && edge.s.lanes >= 4 && edge.s.oneWay && distance(car, { x: -533.6, z: -32.6 }) < 5) {
      const t = along(edge, car)
      addCar(edge, t + 13, 2)
      addCar(edge, t + 8, 0, 'bike')
      addCar(edge, t + 17, 0.5, 'motorcycle')
      addCar(edge, t + 24, 0)
    }
    populate(true)
    update(0.001)
  }
  function update(dt, difficulty = level, driver) {
    if (level >= 5 && difficulty < 5) life.reset()
    level = difficulty
    time += dt
    if (key(car.x, car.z) !== sector) refresh()
    if (time > refill) {
      populate(false)
      refill = time + 1.8
    }
    car.dx = Math.sin(car.yaw)
    car.dz = -Math.cos(car.yaw)
    car.idle = Math.abs(car.speed) < 0.2 ? (car.idle || 0) + dt : 0
    while (sounds.length && time - sounds[0].time > 2) sounds.shift()
    patrol = police.find(
      (a) =>
        distance(a, car) < 120 &&
        along(car, a) > -3 &&
        Math.abs(across(car, a)) < 32 &&
        a.dx * car.dx + a.dz * car.dz > 0.65,
    )
    for (let i = incidents.length - 1; i >= 0; i--) {
      if (distance(car, incidents[i]) > 175) incidents.splice(i, 1)
    }
    const leaving = parking?.cars ?? []
    const vehicles = [car, ...cars, ...guests, ...leaving, ...incidents.filter((a) => !a.walk), ...police.filter((a) => distance(a, car) < 200)]
    street.update(time,level,night?22:world.weather?.hour,vehicles,dt,world.goal)
    vehicles.push(...street.cars,...street.works)
    for (const a of [...incidents]) {
      const struck = afterImpact(a, dt, network, vehicles, places?.isBlocked)
      if (!struck) continue
      retire(struck)
      sounds.push({ type: 'crash', x: struck.x, z: struck.z, time, force: struck.incident.force })
    }
    for (const prop of toppled) tumble(prop, dt)
    const walkers = [],
      pedestrians = []
    const localPeople = people.filter((p) => !p.hidden && distance(p, car) < 90)
    if (driver && !driver.inside) localPeople.push(driver)
    localPeople.push(...life.visitors, ...risks.actors.filter((a) => a.walk))
    const beside = neighbours(localPeople)
    const parked = [...police, ...street.cars].filter((a) => distance(a, car) < 120)
    for (const p of people) {
      const d = distance(p, car)
      if (d > 175) continue
      if (p.mark) walkAcross(p, time, dt, vehicles)
      else
        stroll(p, dt, { car, time, incidents, isBlocked: places?.isBlocked, peers: d < 90 ? beside(p) : [], parked, ways: d < 110 ? ways : undefined })
      if (p.crossing) walkers.push(p)
      else if (d < 12 && !p.hidden) pedestrians.push(p)
    }
    keepApart(localPeople, neighbours(localPeople), dt)
    keepOffDogs(localPeople, dt)
    if (ways) keepOffSolids(localPeople, ways, dt)
    poncho.update(people, time, dt)
    risks.update(density(), controls, time, dt, vehicles)
    if (level >= 5) life.update(controls, time, dt, vehicles)
    walkers.push(...risks.actors, ...life.visitors,...street.walkers)
    if (parking) cars.push(...parking.update(car, time, dt, vehicles, people))
    obstacles = [
      ...cars,
      ...guests,
      ...leaving,...street.cars,
      ...forecourt.guests.filter((a) => distance(a, car) < 12),
      ...police.filter((a) => distance(a, car) < 12),
      ...walkers,
      ...pedestrians,
      ...incidents.filter((a) => !a.walk),
    ]
    walkers.push(...incidents.filter((a) => a.walk))
    if (driver) {
      const onFoot = { ...driver, walk: true, crossing: true, dx: Math.sin(driver.yaw), dz: -Math.cos(driver.yaw) }
      walkers.push(onFoot, ...(driver.reserved ?? []).map((spot) => ({ ...onFoot, ...spot, speed: 0 })))
    }
    const byEdge = indexByEdge(cars)
    const obstruction = playerObstruction(car, vehicles, controls, time)
    for (let i = cars.length - 1; i >= 0; i--) {
      const a = cars[i]
      if (a.motorcycle) a.reckless = !a.delivery && level >= 2 && (level >= 4 || a.seed % 1 < 0.55 + (level - 2) * 0.25)
      courier(a, vehicles, people, time, dt)
      a.curbside = onSidewalk(a)
      advance(a, vehicles, walkers, controls, time, dt, byEdge,level)
      horns.consider(a, car, obstruction, time, dt)
      a.still = a.speed < 0.15 ? (a.still || 0) + dt : 0
      const d = distance(a, car)
      if (a.fugitive && a.surrendered) a.cruise = 0
      if (a.fugitive && a.edge && d < 420) continue
      if (!a.edge || d > 194 || (d > 155 && a.still > 26)) cars.splice(i, 1)
    }
  }
  function retire(actor) {
    actor.signal = 0
    for (const group of [cars, people, risks.actors, life.visitors, police]) {
      const i = group.indexOf(actor)
      if (i !== -1) group.splice(i, 1)
    }
    street.remove(actor)
    forecourt.remove(actor)
    parking?.remove(actor)
    if (actor.id) residents.remove(actor)
    if (!incidents.includes(actor)) incidents.push(actor)
  }
  function alarm(spot) {
    for (const p of people) {
      if (!p.path || p.hidden || distance(p, spot) > 42) continue
      p.fleeing = 5
      if (p.length && Math.cos(Math.atan2(spot.x - p.x, p.z - spot.z) - p.yaw) > 0) p.direction *= -1
    }
  }
  function flee() {
    const onRoad = (e) => !e.deadEnd && e.next && e.length > 24 && e.s.name
    const ahead = rules.routes
      .filter(
        (e) =>
          onRoad(e) &&
          distance(point(e, e.length / 2), car) > 24 &&
          distance(point(e, e.length / 2), car) < 110,
      )
      .map((e) => ({
        e,
        score:
          along(car, point(e, e.length / 2)) * 0.5 -
          Math.abs(across(car, point(e, e.length / 2))) +
          30 * (e.dx * car.dx + e.dz * car.dz),
      }))
      .sort((a, b) => b.score - a.score)[0]?.e
    if (!ahead) return
    const suspect = {
      edge: ahead,
      t: ahead.length / 2,
      lane: 0,
      aim: 0,
      lean: 0,
      nextMove: 0,
      born: -10,
      seed: 37.4,
      model: 'zs',
      paint: 0x16181c,
      fugitive: true,
      cruise: 15.5,
      speed: 9,
      yaw: Math.atan2(ahead.dx, -ahead.dz),
      dx: ahead.dx,
      dz: ahead.dz,
    }
    Object.assign(suspect, lanePosition(ahead, suspect.t, suspect))
    for (let i = cars.length - 1; i >= 0; i--) if (distance(cars[i], suspect) < 8) cars.splice(i, 1)
    cars.push(suspect)
    return suspect
  }
  function collideWithPlace() {
    if (!places) return
    places.contain(car)
    const props = places.propsNear(car, 4)
    const knocked = knockOver(car, props)
    if (knocked) {
      for (const prop of props) {
        if (!prop.knock || toppled.has(prop)) continue
        prop.home = { x: prop.x, z: prop.z }
        toppled.add(prop)
      }
      sounds.push({ type: 'clatter', x: car.x, z: car.z, time, force: knocked.force * 4 })
    }
    return hitSolids(car,street.solids)??hitSolids(car, places.solidsNear(car)) ?? knocked
  }
  function collide() {
    overBump(car, controls)
    const contact = collision(car, obstacles)
    for (const actor of obstacles) if (actor.incident && !incidents.includes(actor)) retire(actor)
    const hit = contact ?? collideWithPlace()
    if (hit && !hit.actor.prop) sounds.push({ type: 'crash', x: car.x, z: car.z, time, force: hit.force })
    return hit ?? life.collide()
  }
  function isClear(spot, radius) {
    return ![...cars, ...police, ...guests, ...(parking?.cars ?? [])].some((a) => {
      const speed = Math.abs(a.speed || 0)
      if (speed < 0.6) return false
      const ahead = along(a, spot)
      const slim = a.bike || a.motorcycle
      const reach = (a.bus ? 5.5 : slim ? 1.1 : 2.3) + radius
      return ahead > -reach && ahead < reach + speed * 1.8 && Math.abs(across(a, spot)) < (a.bus ? 1.3 : slim ? 0.45 : 0.95) + radius
    })
  }
  function isFree(spot, radius) {
    if (places?.isBlocked(spot, radius) || places?.propsNear(spot, 3).some((prop) => !prop.knock && distance(prop, spot) < prop.reach + radius)) return false
    return ![...cars, ...street.cars, ...police, ...guests, ...(parking?.cars ?? [])].some(
      (a) => distance(a, spot) < 7 && Math.abs(a.speed || 0) < 0.6 &&
        Math.abs(along(a, spot)) < (a.bus ? 5.5 : a.bike || a.motorcycle ? 1.1 : 2.3) + radius && Math.abs(across(a, spot)) < (a.bus ? 1.3 : a.bike || a.motorcycle ? 0.45 : 0.95) + radius,
    )
  }
  const world={
    isFree,
    isClear,
    street,
    forecourt,
    cars,
    guests,
    flee,
    alarm,
    stops: rules.stops,
    incidents,
    people,
    games,
    reset,
    update,
    collide,
    police,
    sounds,
    places,
    parked: parking?.cars ?? [],
    hazards: risks.actors,
    visitors: life.visitors,
    birds: life.birds,
    get night() {
      return night
    },
    get patrol() {
      return patrol
    },
    get controls() {
      return controls
    },
    get time() {
      return time
    },
  }
  reset()
  return world
}
