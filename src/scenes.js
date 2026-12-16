import { clamp, lerp } from './drive.js'
import { across, distance, point } from './rules.js'
import { elevation, pavement } from './terrain.js'

const ease = (t) => t * t * (3 - 2 * t)
const phase = (t, from, to) => ease(clamp((t - from) / (to - from), 0, 1))
const bearing = (from, to) => Math.atan2(to.x - from.x, from.z - to.z)

function follow(path, t) {
  const legs = path.slice(1).map((to, i) => ({ from: path[i], to, d: distance(path[i], to) }))
  const total = legs.reduce((sum, leg) => sum + leg.d, 0)
  let left = t * total
  const leg = legs.find((l) => (left <= l.d ? true : ((left -= l.d), false))) ?? legs.at(-1)
  const f = leg.d ? clamp(left / leg.d, 0, 1) : 1
  return {
    x: lerp(leg.from.x, leg.to.x, f),
    z: lerp(leg.from.z, leg.to.z, f),
    yaw: bearing(leg.from, leg.to),
    travelled: t * total,
  }
}

export function dutyScenes(tools) {
  const { place, box, soft, orb, puff, blaze, glow, rod, tire, person } = tools
  const frameOf = (car) => ({ x: car.x, z: car.z, dx: Math.sin(car.yaw), dz: -Math.cos(car.yaw) })
  const heightAt = (goal, p) => (Math.abs(across(goal.s, p)) > goal.s.width + 0.05 ? pavement : 0)

  function stretcher(p, yaw, ground, loaded) {
    place(p, yaw, 1, ground)
    soft(0xf2f2ee, 0, 0.82, 0, 0.56, 0.12, 1.9)
    soft(0xd9552f, 0, 0.9, 0.25, 0.54, 0.09, 1.2)
    box(0xc9ced4, 0, 0.72, 0, 0.6, 0.05, 1.96)
    for (const side of [-1, 1]) {
      rod(0xb8bec4, side * 0.26, 0.7, -0.7, side * 0.26, 0.12, 0.5, 0.035)
      rod(0xb8bec4, side * 0.26, 0.7, 0.7, side * 0.26, 0.12, -0.5, 0.035)
      for (const z of [-0.6, 0.6]) tire(0x1c1e23, side * 0.27, 0.07, z, 0.05, 0.14, 0.14)
    }
    if (loaded) box(0xffffff, 0, 0.93, -0.72, 0.4, 0.09, 0.28)
  }
  function lying(patient, p, yaw, ground, raised) {
    person(
      {
        ...patient,
        x: p.x,
        z: p.z,
        yaw,
        ground: ground + raised,
        fall: 0,
        sit: 0,
        speed: 0,
        uniform: raised ? 'patient' : undefined,
        recline: 1,
      },
      0,
      2,
    )
  }

  function rescue(trip, car, time) {
    const { state } = trip.service
    const goal = trip.target
    const road = { ...goal }
    const spot = point(road, 1.2, across(road, goal.curb) + 1.1)
    const t = trip.wait
    const frame = frameOf(car)
    const back = point(frame, -4, 0.2),
      corner = point(frame, -4, Math.max(1.9, across(frame, spot) * 0.6))
    const arrive = [back, corner, spot]
    const going = phase(t, 1.4, 5),
      lifted = phase(t, 6.6, 7.6),
      returning = phase(t, 8, 12.4),
      loaded = phase(t, 12.6, 13.8)
    const carried = returning > 0
    const pose = follow(arrive, carried ? 1 - returning : going)
    const walking = (going > 0 && going < 1) || (returning > 0 && returning < 1)
    const direction = carried ? pose.yaw + Math.PI : pose.yaw
    const ground = heightAt(goal, pose)
    if (t > 0.9 && loaded < 1) {
      const inside = loaded
        ? { x: lerp(pose.x, car.x, loaded * 0.8), z: lerp(pose.z, car.z, loaded * 0.8) }
        : pose
      const yaw = loaded ? car.yaw : direction
      stretcher(inside, yaw, ground + loaded * 0.35, carried)
      if (lifted)
        lying(
          state.patient,
          { x: lerp(spot.x, inside.x, lifted), z: lerp(spot.z, inside.z, lifted) },
          yaw,
          ground,
          0.86 * lifted + loaded * 0.35,
        )
      const heading = { ...pose, dx: Math.sin(direction), dz: -Math.cos(direction) }
      for (const [i, end] of [1.35, -1.35].entries()) {
        if (loaded > 0.7) continue
        const working = going === 1 && !carried
        const at = point(heading, working ? end * 0.55 : end, working ? 0.75 : 0)
        person(
          {
            ...at,
            yaw: working ? bearing(at, spot) : direction,
            uniform: 'medic',
            seed: 31 + i * 4.7,
            female: i === 1,
            sit: working && t > 5 ? 0.55 * phase(t, 5, 5.6) * (1 - phase(t, 6.8, 7.6)) : 0,
            onGrass: false,
            ground: heightAt(goal, at),
            hands:
              walking || carried
                ? { spread: 0.22, height: 0.02, reach: i ? 0.35 : -0.25 }
                : { spread: 0.14, height: 0.12, reach: 0.4 },
          },
          walking ? pose.travelled * 5 : 0,
          2,
        )
      }
    }
    if (!lifted) lying(state.patient, spot, goal.yaw + 0.5, pavement, 0)
    const friend = point(road, 2.4, across(road, goal.curb) + 0.5)
    person(
      {
        ...friend,
        yaw: bearing(friend, t ? spot : car),
        seed: state.patient.seed + 41,
        wave: t ? undefined : time * 1.6,
        idle: true,
        talking: t > 0,
        ground: pavement,
      },
      0,
      2,
    )
  }

  function handover(trip, car) {
    const goal = trip.target
    const t = trip.wait
    if (!t) return
    const { state } = trip.service
    const frame = frameOf(car)
    const out = phase(t, 0.8, 2.2),
      roll = phase(t, 2.4, 9.8)
    const side = Math.sign(across(frame, goal.door)) || 1
    const back = point(frame, -4.3, 0)
    const door = point({ ...goal, dx: goal.dx, dz: goal.dz }, 0, across(goal, goal.door) + 2.6)
    const pose = follow([back, point(frame, -4.5, side * 2), door], roll)
    const at = out < 1 ? { x: lerp(car.x, back.x, out), z: lerp(car.z, back.z, out) } : pose
    const yaw = roll > 0 ? pose.yaw : car.yaw
    const ground = heightAt(goal, at) + (1 - out) * 0.35
    const gone = phase(t, 9.6, 10.4)
    if (gone >= 1) return
    stretcher(at, yaw, ground, true)
    lying(state.patient, at, yaw, ground, 0.86)
    const heading = { ...at, dx: Math.sin(yaw), dz: -Math.cos(yaw) }
    for (const [i, end] of [1.35, -1.35].entries()) {
      const spot = point(heading, end, 0)
      person(
        {
          ...spot,
          yaw,
          uniform: 'medic',
          seed: 31 + i * 4.7,
          female: i === 1,
          ground: heightAt(goal, spot),
          hands: { spread: 0.22, height: 0.02, reach: i ? 0.35 : -0.25 },
        },
        roll > 0 && roll < 1 ? pose.travelled * 5 : 0,
        2,
      )
    }
  }

  function flames(state, time) {
    for (const focus of state.foci) {
      if (focus.heat <= 0) {
        if (focus.cooled === undefined) focus.cooled = time
        const age = time - focus.cooled
        if (age > 6) continue
        place(focus, 0, 1, 0)
        for (let i = 0; i < 3; i++) {
          const t = (age * 0.5 + i / 3) % 1
          puff(0xe6ebee, Math.sin(i * 2 + focus.seed) * 0.3, focus.y + t * 2.4, 0, 0.3 + t * 0.7)
        }
        continue
      }
      const { heat, seed, y } = focus
      place(focus, Math.atan2(state.front.dx, -state.front.dz), 1, 0)
      for (let i = 0; i < 16; i++) {
        const t = (time * 1.5 + i / 16 + seed) % 1
        const size = heat * (0.75 - 0.55 * t) * (0.8 + 0.3 * Math.sin(time * 11 + i * 3))
        const sway = Math.sin(time * 5 + i * 2.2 + seed) * 0.2
        blaze(
          [0xffe27a, 0xffb02f, 0xff6a14, 0xd93409][Math.min(3, Math.floor(t * 4))],
          ((i % 5) - 2) * 0.24 * heat + sway * t,
          y - 0.5 + t * 2.1 * heat,
          -0.1 - 0.25 * t,
          size * 0.95,
          size * 1.9,
          size * 0.8,
        )
      }
      for (let i = 0; i < 9; i++) {
        const t = (time * 0.28 + i / 9 + seed) % 1
        puff(
          t < 0.3 ? 0x2c2a2b : 0x4a4849,
          Math.sin(seed + i + time * 0.4) * 0.5,
          y + 1.2 + t * 7.5,
          -0.3 - t * 1.6,
          heat * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * (1 + t * 3.4),
        )
      }
    }
  }
  function water(from, focus, time, height = 3.5) {
    const muzzle = { ...point(frameOf(from), 1.9, 0) }
    const base = elevation(muzzle.x, muzzle.z) + height,
      end = elevation(focus.x, focus.z) + focus.y
    const reach = distance(muzzle, focus)
    for (let i = 0; i < 60; i++) {
      const t = (time * 2.2 + i / 60) % 1
      const p = { x: lerp(muzzle.x, focus.x, t), z: lerp(muzzle.z, focus.z, t) }
      const y = lerp(base, end, t) + 4 * t * (1 - t) * Math.min(2.6, reach * 0.14)
      place(p, i * 2.4, 1, y - elevation(p.x, p.z))
      const jitter = 0.05 + t * 0.3
      puff(
        i % 4 ? 0xcdeaf6 : 0xffffff,
        Math.sin(i * 7.3 + time * 20) * jitter,
        Math.cos(i * 4.1 + time * 17) * jitter,
        0,
        0.2 + t * 0.5,
        0.2 + t * 0.5,
        0.6,
      )
    }
  }
  function fire(trip, car, time) {
    const { state } = trip.service
    flames(state, time)
    for (const { from, focus } of state.jets ?? []) water(from, focus, time)
    if (state.onScene > 1.5) {
      const spot = point(frameOf(car), 0.4, Math.sign(across(frameOf(car), state.front)) * 2.2)
      person(
        {
          ...spot,
          yaw: bearing(spot, state.front),
          uniform: 'firefighter',
          seed: 52,
          idle: true,
          ground: heightAt(trip.target, spot),
          hands: { spread: 0.12, height: 0.2, reach: 0.36 },
        },
        0,
        2,
      )
    }
    for (let i = 0; i < 3; i++) {
      const spot = point(
        state.front,
        Math.max(2.4, state.front.edge ? state.front.edge - 0.9 : 3),
        -4.6 - i * 0.9,
      )
      person(
        {
          ...spot,
          yaw: bearing(spot, state.front),
          seed: 60 + i * 7.7,
          idle: true,
          activity: i === 1 ? 'phone' : null,
          talking: i === 0,
          ground: pavement,
        },
        0,
        1,
      )
    }
  }

  function drawCat(p, yaw, lift, time, curled) {
    place(p, yaw, 1, lift)
    const coat = 0xd98a3d
    soft(coat, 0, 0.16, 0.04, 0.15, 0.17, 0.36)
    orb(coat, 0, 0.3, -0.17, 0.17, 0.15, 0.16)
    for (const side of [-1, 1]) {
      box(coat, side * 0.05, 0.39, -0.17, 0.045, 0.06, 0.03, 0, 0, side * 0.2)
      orb(0x9be36a, side * 0.04, 0.31, -0.245, 0.03)
      if (!curled) for (const z of [-0.08, 0.14]) rod(coat, side * 0.05, 0.12, z, side * 0.05, 0.01, z, 0.04)
    }
    rod(coat, 0, 0.2, 0.2, Math.sin(time * 2.4) * 0.12, 0.44, 0.32, 0.04)
  }
  function catRescue(trip, car, time) {
    const { state } = trip.service
    const { tree } = state
    const t = trip.wait
    const goal = trip.target
    const top = Math.min(4.6, tree.shape.height * 0.86)
    const branch = point({ x: tree.x, z: tree.z, dx: goal.dx, dz: goal.dz }, -0.42)
    const base = point({ x: tree.x, z: tree.z, dx: goal.dx, dz: goal.dz }, -1.55)
    const start = point(frameOf(car), 1.2, 1.9)
    const owner = point({ x: tree.x, z: tree.z, dx: goal.dx, dz: goal.dz }, -3.4, 0.7)
    const walk = phase(t, 0.6, 4),
      climb = phase(t, 4.8, 8.6),
      grab = phase(t, 8.8, 9.6),
      down = phase(t, 10, 13.4),
      give = phase(t, 13.8, 16.6)
    const ladderYaw = bearing(base, tree)
    if (t > 3.8 && t < 18.6) {
      place(base, ladderYaw, 1, pavement)
      const lean = 1.12
      for (const side of [-1, 1]) rod(0xc9ced4, side * 0.22, 0, 0, side * 0.2, top + 0.3, -lean, 0.06)
      for (let i = 1; i < 13; i++) {
        const f = i / 13
        rod(0xb0b6bc, -0.21, f * (top + 0.3), -lean * f, 0.21, f * (top + 0.3), -lean * f, 0.035)
      }
    }
    const up = climb * (1 - down) * (top - 1.35)
    const high = up / Math.max(0.1, top - 1.35)
    let p, yaw, step
    if (give > 0) {
      const path = follow([base, owner], give * 0.8)
      p = path
      yaw = path.yaw
      step = give < 1 ? path.travelled * 5 : 0
    } else if (climb > 0) {
      p = { x: lerp(base.x, branch.x, high * 0.62), z: lerp(base.z, branch.z, high * 0.62) }
      yaw = ladderYaw
      step = (climb + down) * 26
    } else {
      const path = follow([start, base], walk)
      p = path
      yaw = walk < 1 ? path.yaw : ladderYaw
      step = walk < 1 ? path.travelled * 5 : 0
    }
    if (t > 0.5) {
      const holding = grab > 0.5 && give < 0.95
      const hands = holding
        ? { spread: 0.1, height: 0.22, reach: 0.26 }
        : climb > 0 && !give
          ? { spread: 0.2, height: 0.5 + 0.1 * Math.sin(step), reach: 0.36 }
          : undefined
      person(
        { ...p, yaw, uniform: 'firefighter', seed: 52, ground: heightAt(goal, p), raised: up, hands },
        step,
        2,
      )
      if (holding)
        drawCat(
          point({ ...p, dx: Math.sin(yaw), dz: -Math.cos(yaw) }, 0.3),
          yaw + 1.4,
          pavement + up + 1.02,
          time,
          true,
        )
    }
    if (grab <= 0.5)
      drawCat(branch, bearing(branch, owner) + 0.5 * Math.sin(time * 0.7), top + 0.12, time, false)
    const received = give >= 0.95
    person(
      {
        ...owner,
        yaw: bearing(owner, received ? car : base),
        seed: 14.2,
        female: true,
        idle: true,
        ground: pavement,
        wave: received || !t ? time * 1.4 : undefined,
        hands: received ? { spread: 0.1, height: 0.2, reach: 0.24 } : undefined,
        look: 0,
      },
      0,
      2,
    )
    if (received)
      drawCat(
        point({ ...owner, dx: Math.sin(bearing(owner, car)), dz: -Math.cos(bearing(owner, car)) }, 0.27),
        bearing(owner, car) + 1.5,
        pavement + 1,
        time,
        true,
      )
  }

  function chase(trip, car, time) {
    const { state } = trip.service
    for (const { from, to, hit } of state.tracers) {
      place(from, 0, 1, 0.95)
      glow(0xffe9a0, 0, 0, 0, 0.2, 0.2, 0.2, time * 30)
      const length = distance(from, to)
      const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 }
      place(middle, bearing(from, to), 1, 0.7)
      glow(0xfff0b8, 0, 0, 0, 0.025, 0.025, length)
      if (hit) {
        place(to, 0, 1, 0.3)
        for (let i = 0; i < 5; i++)
          glow(0xffb13b, Math.sin(i * 2.5) * 0.25, 0.1 + 0.1 * i, Math.cos(i * 2.5) * 0.25, 0.06)
      }
    }
    const { suspect } = state
    if (!suspect || !(state.held > 0.15)) return
    const t = state.held
    const frame = frameOf(suspect)
    const out = phase(t, 0.2, 1)
    const spot = { ...point(frame, lerp(-0.1, -0.2, out), lerp(-0.4, -1.75, out)) }
    person(
      {
        ...spot,
        yaw: bearing(spot, car),
        seed: 37.4,
        female: false,
        idle: true,
        speed: 0,
        hands: { spread: 0.24, height: 0.82, reach: 0.05 },
        ground: 0,
      },
      0,
      2,
    )
    const officer = point(frameOf(car), 0.3, -1.6)
    person(
      {
        ...officer,
        yaw: bearing(officer, spot),
        uniform: 'police',
        seed: 18.3,
        idle: true,
        hands: { spread: 0.05, height: 0.42, reach: 0.5 },
        ground: heightAt(trip.target, officer),
      },
      0,
      2,
    )
  }

  const draw = { rescue, handover, fire, cat: catRescue, chase }
  return (trip, car, time) => {
    if (!trip.scene || (trip.scene !== 'chase' && distance(trip.target, car) > 130)) return
    draw[trip.scene](trip, car, time)
  }
}
