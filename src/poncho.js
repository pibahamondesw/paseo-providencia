import { angle, clamp, randomSource } from './drive.js'
import { persona } from './persona.js'
import { distance } from './rules.js'

export const ponchoChance = 0.4
const sightRange = 15
const forgetRange = 45
const duration = 2.1
const armLength = 0.72

const facing = (from, to) => Math.atan2(to.x - from.x, from.z - to.z)
const pulse = (t, from, peak, until) =>
  clamp(t < peak ? (t - from) / (peak - from) : (until - t) / (until - peak), 0, 1)

const available = (p) => !p.hidden && !p.incident && !p.leap && !p.mark && !p.seated && !p.fleeing

function choosePair(members, random) {
  const ready = members.filter(available)
  if (ready.length < 2) return null
  const hitter = ready[Math.floor(random() * ready.length)]
  const victim = ready.filter((p) => p !== hitter).sort((a, b) => distance(a, hitter) - distance(b, hitter))[0]
  return distance(hitter, victim) < 2.4 ? { hitter, victim } : null
}

function begin({ hitter, victim }, members) {
  const away = distance(hitter, victim)
  const step = Math.max(0, away - armLength)
  for (const p of members) p.pause = Math.max(p.pause ?? 0, duration)
  return {
    hitter,
    victim,
    age: 0,
    from: { x: hitter.x, z: hitter.z },
    step: { x: ((victim.x - hitter.x) / away) * step, z: ((victim.z - hitter.z) / away) * step },
    yaws: [hitter.yaw, victim.yaw],
  }
}

function finish({ hitter, victim, from, yaws }) {
  Object.assign(hitter, from, { punch: 0, shout: 0, yaw: yaws[0] })
  Object.assign(victim, { flinch: 0, yaw: yaws[1] })
}

function turnTowards(person, yaw, dt) {
  person.yaw += angle(yaw - person.yaw) * (1 - Math.exp(-dt * 11))
}

function perform(scene, dt) {
  const { hitter, victim, from, step, yaws } = scene
  scene.age += dt
  const { age } = scene
  const near = clamp(age / 0.35, 0, 1) * clamp((duration - age) / 0.45, 0, 1)
  hitter.x = from.x + step.x * near
  hitter.z = from.z + step.z * near
  const returning = age > duration - 0.5
  turnTowards(hitter, returning ? yaws[0] : facing(hitter, victim), dt)
  turnTowards(victim, returning ? yaws[1] : facing(victim, hitter) - 0.7, dt)
  hitter.punch = pulse(age, 0.3, 0.5, 0.85)
  hitter.shout = age > 0.25 ? 1 : 0
  victim.flinch = pulse(age, 0.45, 0.7, 1.9)
}

export function ponchoGame(car, sounds) {
  const random = randomSource(4177)
  const scenes = new Map()
  const spotted = new Set()
  function notice(friends, time) {
    const nearest = Math.min(...friends.members.map((p) => distance(p, car)))
    if (nearest > forgetRange) spotted.delete(friends)
    if (nearest > sightRange || spotted.has(friends) || Math.abs(car.speed) < 1.5) return
    spotted.add(friends)
    if (random() >= ponchoChance) return
    const pair = choosePair(friends.members, random)
    if (!pair) return
    scenes.set(friends, begin(pair, friends.members))
    const { hitter } = pair
    const { age, female } = persona(hitter)
    sounds.push({ type: 'poncho', x: hitter.x, z: hitter.z, time, speaker: { age, female, seed: hitter.seed } })
  }
  return {
    update(people, time, dt) {
      for (const [friends, scene] of scenes) {
        const interrupted = [scene.hitter, scene.victim].some((p) => p.incident || p.leap)
        if (interrupted) {
          for (const p of [scene.hitter, scene.victim]) Object.assign(p, { punch: 0, flinch: 0, shout: 0 })
          scenes.delete(friends)
          continue
        }
        perform(scene, dt)
        if (scene.age < duration) continue
        finish(scene)
        scenes.delete(friends)
      }
      if (car.service) return
      const groups = new Set()
      for (const p of people) if (p.friends && !scenes.has(p.friends)) groups.add(p.friends)
      for (const friends of groups) notice(friends, time)
    },
    reset() {
      scenes.clear()
      spotted.clear()
    },
  }
}
