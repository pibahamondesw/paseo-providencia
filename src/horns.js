import { across, along, leftTurnLane, nextControl, phase } from './rules.js'
import { gapAhead } from './impact.js'

const quietBetweenHorns = 2.5
const driverCooldown = 9

export function playerObstruction(car, vehicles, controls, time) {
  const { mark, distance } = nextControl(car, controls)
  const hasRoomAhead = !vehicles.some((b) => b !== car && gapAhead(car, b) < 7)
  const waitingForLight = mark?.type === 'light' && distance < 22
  return {
    hasRoomAhead,
    waitingForLight,
    ignoresGreen: waitingForLight && phase(mark, time, leftTurnLane(mark, car)) === 'green',
    yieldsToOthers: !waitingForLight && !!mark && mark.type !== 'bump' && distance < 12,
  }
}

function isWaitingBehind(a, car) {
  return a.speed < 0.4 && a.dx * car.dx + a.dz * car.dz > 0.8 && gapAhead(a, car) < 5
}

function isHeadOn(a, car) {
  const ahead = along(a, car)
  return (
    Math.abs(car.speed) > 1.5 &&
    ahead > 3 &&
    ahead < 26 &&
    Math.abs(across(a, car)) < 2 &&
    a.dx * car.dx + a.dz * car.dz < -0.75
  )
}

function wasCutOff(a, car) {
  const space = gapAhead(a, car)
  if (space > 14 || a.speed < 4.5) return false
  const closing = a.speed - car.speed * (a.dx * car.dx + a.dz * car.dz)
  return closing > 2.5 && closing ** 2 / (2 * Math.max(0.4, space)) > 4.6
}

export function hornFor(a, car, obstruction, dt) {
  if (a.bike) return
  if (a.touched) {
    a.touched = false
    return { length: 0.9, urgent: true }
  }
  if (isHeadOn(a, car) || wasCutOff(a, car)) return { length: 0.75, urgent: true }
  const unjustified = obstruction.hasRoomAhead && car.signal !== 2 && !obstruction.yieldsToOthers
  const greenIgnored = obstruction.ignoresGreen
  const blocksTheLane = !obstruction.waitingForLight && car.idle > 9
  if (unjustified && (greenIgnored || blocksTheLane) && isWaitingBehind(a, car)) {
    a.waitingOnPlayer = (a.waitingOnPlayer || 0) + dt
    if (a.waitingOnPlayer > (greenIgnored ? 1.2 + a.mood.patience * 0.45 : a.mood.patience))
      return { length: (a.honks ?? 0) ? 0.5 : 0.18 }
  } else {
    a.waitingOnPlayer = 0
    a.honks = 0
  }
}

export function hornSection(sounds) {
  let silentUntil = 0
  return {
    reset() {
      silentUntil = 0
    },
    consider(a, car, obstruction, time, dt) {
      const horn = hornFor(a, car, obstruction, dt)
      if (!horn || time < silentUntil || time < (a.nextHorn ?? 0)) return
      sounds.push({
        type: 'horn',
        x: a.x,
        z: a.z,
        time,
        pitch: (a.seed ?? 0) % 1,
        heavy: !!a.bus,
        length: horn.length,
      })
      silentUntil = time + quietBetweenHorns
      a.nextHorn = time + driverCooldown
      a.honks = (a.honks ?? 0) + 1
      a.hornUntil = time + horn.length
    },
  }
}
