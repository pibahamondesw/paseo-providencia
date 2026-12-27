import { clamp, key } from './drive.js'

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const point = (s, t, o = 0) => ({ x: s.x + s.dx * t - s.dz * o, z: s.z + s.dz * t + s.dx * o })
export const along = (s, p) => (p.x - s.x) * s.dx + (p.z - s.z) * s.dz
export const across = (s, p) => (p.z - s.z) * s.dx - (p.x - s.x) * s.dz
const dot = (a, b) => a.dx * b.dx + a.dz * b.dz

const mainCycle = 32,
  arrowTime = 10
export function cycleTime(mark, time) {
  const period = mark.period ?? mainCycle
  if (!mark.arrows) return (time + mark.offset + mark.axis * 16) % period
  const t = (time + mark.offset) % period
  return t >= mainCycle ? t : (t + mark.axis * 16) % mainCycle
}

export function redTimeLeft(mark, time) {
  const t = cycleTime(mark, time)
  if (t < 15) return 0
  return Math.max(0, (mark.arrows ? mainCycle : mark.period ?? mainCycle) - t)
}

export function leftTurnLane(mark, actor) {
  return !!mark.leftTurn && Math.abs(across(mark, actor) - leftLaneOffset(mark)) < mark.s.laneWidth / 2
}

export const leftLaneOffset = ({ s, width, oneWay }) => s.laneWidth / 2 - (oneWay ? width : 0)

export function arrowPhase(mark, time) {
  const t = cycleTime(mark, time) - mainCycle - arrowTime * (mark.arrowStage ?? 0)
  return t < 0 || t >= 8.5 ? 'red' : t < 6.5 ? 'green' : 'yellow'
}

export function phase(mark, time, left = false) {
  const t = cycleTime(mark, time)
  const state = t < 12.5 ? 'green' : t < 15 ? 'yellow' : 'red'
  return left && (mark.leftTurn === 'exclusive' || state === 'red') ? arrowPhase(mark, time) : state
}

export function pedestrianPhase(mark,time){
 const t=cycleTime(mark,time)
 if(t < 16 || t >= 28.5) return 'red'
 return t >=25.5 ? 'flashing' : 'green'
}

function pedestrianPosts(network,m){
 const posts=[]
 for(const side of [-1,1]){
   const shared=Math.sign(m.post)===side
   let offset=shared?m.post:side*(m.width+.65)
   let t=-1.65
   if(!shared){
     let clear=false
     for(let margin=.65;margin<20&&!clear;margin+=.6){
       offset=side*(m.width+margin)
       for(t=-1.65;t>=-5;t-=.6){
         const p=point(m,t,offset)
         if(network.closest(p.x,p.z,null,true)?.edge>.35){clear=true;break}
       }
     }
     if(!clear) continue
   }
   posts.push({...point(m,t,offset),side,shared})
 }
 return posts
}

export function humpHeight(t) {
  return Math.abs(t) < 1.8 ? 0.08 * (1 + Math.cos((t * Math.PI) / 1.8)) : 0
}

function discardDeadEnds(routes) {
  const usable = new Set(routes)
  for (const edge of routes) edge.next = edge.options[0]
  let shrinking = true
  while (shrinking) {
    shrinking = false
    for (const edge of usable) {
      edge.options = edge.options.filter((next) => usable.has(next))
      if (edge.options.length) continue
      usable.delete(edge)
      shrinking = true
    }
  }
  for (const edge of routes) {
    edge.deadEnd = !usable.has(edge)
    edge.next = edge.options[0] ?? edge.next
    if (edge.forks && !edge.forks.every((fork) => usable.has(fork))) delete edge.forks
  }
}

function streetGraph(segments) {
  const nodes = new Map()
  function junction(x, z) {
    const id = x + ',' + z
    if (!nodes.has(id)) nodes.set(id, { x, z, arms: [], out: [] })
    return nodes.get(id)
  }
  const routes = []
  for (const s of segments) {
    const a = junction(s.x, s.z),
      b = junction(s.u, s.v)
    s.marks = []
    s.streetSigns = []
    for (const sign of [1, -1]) {
      const from = sign === 1 ? a : b,
        to = sign === 1 ? b : a
      const edge = {
        s,
        from,
        to,
        x: from.x,
        z: from.z,
        dx: s.dx * sign,
        dz: s.dz * sign,
        sign,
        length: s.length,
      }
      to.arms.push(edge)
      if (!s.oneWay || s.oneWay === sign) {
        from.out.push(edge)
        routes.push(edge)
      }
    }
  }
  for (const edge of routes) {
    const score = (next) => dot(edge, next) + (edge.s.name === next.s.name ? 0.4 : 0)
    edge.options = edge.to.out
      .filter((next) => next.s !== edge.s && dot(edge, next) > -0.65)
      .sort((a, b) => score(b) - score(a))
    if (edge.s.oneWay && edge.s.lanes === 2) {
      const forks = edge.to.out.filter(
        (n) => n.s.name === edge.s.name && n.s.oneWay && n.s.lanes === 1 && dot(n, edge) > 0.8,
      )
      if (forks.length === 2)
        edge.forks = forks.sort((a, b) => across(edge, point(b, 1)) - across(edge, point(a, 1)))
    }
  }
  discardDeadEnds(routes)
  return { routes, nodes }
}

function junctions(nodes) {
  const junctions = []
  for (const node of nodes.values()) {
    if (node.arms.length < 3 || node.junction) continue
    const members = new Set([node])
    for (const member of members) {
      for (const arm of member.arms) {
        const neighbor = arm.from
        if (neighbor.arms.length >= 3 && !neighbor.junction && distance(node, neighbor) < 21)
          members.add(neighbor)
      }
    }
    const approaches = [...members].flatMap((n) => n.arms.filter((e) => !members.has(e.from)))
    if (approaches.length < 2) continue
    const major = approaches.reduce((a, b) => (a.s.lanes >= b.s.lanes ? a : b))
    if (!approaches.some((e) => Math.abs(dot(e, major)) < 0.82)) continue
    const junction = {
      members,
      approaches,
      major,
      features: [],
      offset: Math.floor(Math.abs(node.x + node.z) * 0.098) % 32,
    }
    for (const member of members) member.junction = junction
    junctions.push(junction)
  }
  return junctions
}

function mapFeatures(network, marks, groups) {
  const roads = Map.groupBy(network.segments, (s) => s.road)
  const features = []
  for (const [tag, locations] of Object.entries(marks)) {
    for (const [x, z, road, direction = 0] of locations) {
      const p = { x, z, tag, direction }
      let nearest = 2
      for (const s of roads.get(road) ?? [network.closest(x, z)?.s]) {
        if (!s) continue
        const projection = point(s, clamp(along(s, p), 0, s.length))
        const d = distance(projection, p)
        if (d >= nearest) continue
        nearest = d
        p.s = s
        p.position = projection
      }
      if (!p.s) continue
      features.push(p)
      if (tag === 'bump') continue
      let best = 22
      for (const group of groups) {
        for (const n of group.members) {
          if (Math.abs(x - n.x) > best || Math.abs(z - n.z) > best) continue
          const d = distance(n, p)
          if (d < best && n.arms.some((e) => e.s.road === p.s.road)) {
            p.group = group
            best = d
          }
        }
      }
      p.group?.features.push(p)
    }
  }
  return features
}

function removeArrow(mark) {
  if (mark.leftTurn === 'exclusive') delete mark.turning.from.leftTurn
  delete mark.leftTurn
  delete mark.turning
}

function synchronize(controls) {
  const pending = new Set(controls.filter((m) => m.type === 'light'))
  for (const first of pending) {
    const signals = new Set([first])
    pending.delete(first)
    for (const current of signals) {
      for (const other of pending) {
        if (
          current.center !== other.center &&
          distance(current, other) > 22 &&
          distance(current.center, other.center) > 24
        )
          continue
        pending.delete(other)
        signals.add(other)
      }
    }
    const sorted = [...signals].sort((a, b) => b.width - a.width)
    const axes = sorted.map((m) => [m])
    for (const alignment of [0.9, 0.72]) {
      for (let i = 0; i < axes.length; i++) {
        for (let j = axes.length - 1; j > i; j--) {
          if (axes[i].every((a) => axes[j].every((b) => Math.abs(dot(a, b)) > alignment))) {
            axes[i].push(...axes.splice(j, 1)[0])
          }
        }
      }
    }
    for (const [axis, group] of axes.entries()) {
      for (const m of group) {
        m.axis = axis
        m.offset = sorted[0].offset
      }
    }
    if (axes.length > 2) for (const m of signals) removeArrow(m)
    const protectedAxes = axes.filter((group) => group.some((m) => m.leftTurn))
    for (const [stage, group] of protectedAxes.entries()) for (const m of group) m.arrowStage = stage
    const arrows = protectedAxes.length
    const period = arrows ? mainCycle + arrows * arrowTime : Math.max(2, axes.length) * 16
    for (const m of signals) Object.assign(m, { period, arrows })
  }
}

function roadside(network, m, t, available) {
  for (const side of [1, -1]) {
    for (const margin of [0.65, 1.1, 1.65, 2.35]) {
      const offset = (m.width + margin) * side
      const p = point(m, t, offset)
      if ((network.closest(p.x, p.z, null, true)?.edge ?? 0) > 0.35 && (!available || available(p)))
        return offset
    }
  }
  return null
}

function farSignal(network, mark, nearby) {
  const posts = []
  for (const m of nearby) {
    if (m.post) posts.push(point(m, m.type === 'bump' ? -9 : -1.65, m.post))
    if (m.repeater) posts.push(point(m, m.repeater.t, m.repeater.offset))
    posts.push(...m.s.streetSigns)
  }
  const available = (p) =>
    along(mark, p) > along(mark, mark.center) + 1 && posts.every((q) => distance(p, q) > 0.85)
  const junction = mark.center.junction
  const opposite = junction?.approaches
    .filter((e) => dot(mark, e) < -0.8 && along(mark, e.to) > 0)
    .sort((a, b) => dot(mark, a) - dot(mark, b))[0]
  const exit = opposite
    ? { ...opposite.to, dx: -opposite.dx, dz: -opposite.dz, width: opposite.s.width }
    : { ...mark.center, dx: mark.dx, dz: mark.dz, width: mark.width }
  const crossing = opposite?.s.marks.find((m) => m.center === opposite.to && m.paint)
  const setback = crossing ? along(exit, crossing) + 1.65 : (mark.crossStreet?.width ?? 0) + 3.8
  for (let t = setback; t <= setback + 12; t++) {
    const post = roadside(network, exit, t, available)
    if (post === null) continue
    const p = point(exit, t, post)
    return { t: along(mark, p), offset: across(mark, p) }
  }
  const beyond = along(mark, mark.center) + setback
  for (let t = beyond; t <= beyond + 12; t++) {
    const offset = roadside(network, mark, t, available)
    if (offset !== null) return { t, offset }
  }
}

export function roundabouts(segments) {
  const rings = new Set()
  for (const [road, parts] of Map.groupBy(segments, (s) => s.road)) {
    const first = parts[0],
      last = parts.at(-1)
    if (!first.oneWay || parts.length < 5 || Math.hypot(first.x - last.u, first.z - last.v) > 1) continue
    let turn = 0
    for (let i = 1; i < parts.length; i++)
      turn += Math.atan2(
        parts[i - 1].dx * parts[i].dz - parts[i - 1].dz * parts[i].dx,
        parts[i - 1].dx * parts[i].dx + parts[i - 1].dz * parts[i].dz,
      )
    if (Math.abs(turn) > 4.5) rings.add(road)
  }
  return rings
}

const linkLength = 32

function junctionLinks(routes) {
  const lengths = new Map()
  for (const { s, sign } of routes) if (sign === s.oneWay) lengths.set(s.road, (lengths.get(s.road) ?? 0) + s.length)
  const starts = (e) => e.from.arms.length >= 3 || routes.some((o) => o.to === e.from && o.s.road === e.s.road)
  return (e) => !!e.s.oneWay && e.s.lanes === 1 && lengths.get(e.s.road) < linkLength && starts(e)
}

function liftSignalsFromLinks(routes, controls, place) {
  const isLink = junctionLinks(routes)
  const arriving = Map.groupBy(routes, (e) => e.to)
  const flowOf = (m) => routes.find((e) => e.s === m.s && dot(e, m) > 0.9)
  const feeders = (edge, seen = new Set()) => {
    if (seen.has(edge)) return []
    seen.add(edge)
    return (arriving.get(edge.from) ?? [])
      .filter((e) => e.s !== edge.s && dot(e, edge) > -0.65)
      .flatMap((e) => (isLink(e) ? feeders(e, seen) : [e]))
  }
  const linked = controls.filter((m) => m.type === 'light' && m.s.oneWay && m.s.lanes === 1)
  for (const m of linked) {
    const edge = flowOf(m)
    if (!edge || !isLink(edge)) continue
    const sources = feeders(edge)
    if (!sources.length) continue
    controls.splice(controls.indexOf(m), 1)
    m.s.marks.splice(m.s.marks.indexOf(m), 1)
    for (const e of sources) {
      const governed = controls.some(
        (c) => c.type !== 'bump' && c.type !== 'exit' && dot(c, e) > 0.8 && distance(c, e.to) < 60 && Math.abs(across(e, c)) < e.s.width,
      )
      if (governed || e.length < 8) continue
      const setback = Math.min(e.length - 2, (m.crossStreet?.width ?? 3) + 2.15)
      const moved = place(e, e.to, point(e, e.length - setback), 'light', 0, m.offset, m.crossName, false)
      if (moved) moved.crossStreet = m.crossStreet
    }
  }
}

function namePlates(network, edge, mark, other) {
  if (!edge.s.name) return null
  for (const t of [0.9, 1.6, 2.6, -3.4]) {
    const offset = roadside(network, mark, t, (p) => distance(p, point(mark, -1.65, mark.post)) > 1.8)
    if (offset === null) continue
    const post = { ...point(mark, t, offset), other }
    edge.s.streetSigns.push(post)
    return post
  }
  return null
}

const surveyedSignals = [
  [-251.3, 1685.3, 'Av. Antonio Varas'],
  [-239.8, 1694.5, 'Vasconia'],
]

function facesOpposingLane(routes) {
  const carriageways = Map.groupBy(routes.filter((e) => e.s.oneWay === e.sign && e.s.name), (e) => e.s.name)
  return (edge) =>
    !edge.s.oneWay ||
    !!carriageways.get(edge.s.name)?.some((e) => {
      const t = along(e, edge.to), gap = -across(edge, e)
      return dot(e, edge) < -0.85 && t > -15 && t < e.length + 15 && gap > 3 && gap < 45
    })
}

function leftTurnPlan({ exclusive = [], shared = [], banned = [] }, routes) {
  const hasOpposingTraffic = facesOpposingLane(routes)
  const reaches = (spots, edge, range) =>
    spots.some(([x, z, dx, dz]) => distance(edge.to, { x, z }) < range && dot(edge, { dx, dz }) > 0.85)
  return (edge) => {
    const turn = edge.options?.find((next) => edge.dx * next.dz - edge.dz * next.dx < -0.68)
    if (!turn) return
    const { lanes, oneWay } = edge.s
    const spare = lanes >= (oneWay ? 3 : 5), wide = lanes >= (oneWay ? 3 : 6), avenue = lanes >= (oneWay ? 2 : 4)
    if (reaches(exclusive, edge, 40)) return (spare || hasOpposingTraffic(edge)) && { turn, kind: spare ? 'exclusive' : 'shared' }
    if (!hasOpposingTraffic(edge) || reaches(banned, edge, 14)) return
    if (reaches(shared, edge, 30) || (avenue && turn.s.lanes >= 2)) return { turn, kind: wide ? 'exclusive' : 'shared' }
  }
}

function placeSurveyedSignals(network, routes, controls, place) {
  for (const [x, z, name] of surveyedSignals) {
    const p = { x, z }
    const edge = routes
      .filter((e) => e.s.name === name && Math.abs(across(e, p)) < 1.5 && along(e, p) >= -0.5 && along(e, p) <= e.length + 0.5)
      .sort((a, b) => Math.abs(across(a, p)) - Math.abs(across(b, p)))[0]
    const leader = edge && controls.find((m) => m.type === 'light' && m.s.name === 'Av. Antonio Varas' && distance(m, p) < 45)
    if (!leader) continue
    const known = controls.find((m) => m.type === 'exit' && distance(m, p) < 2.5)
    const mark = place(edge, edge.to, point(edge, along(edge, p)), 'light', leader.axis, leader.offset, '', false)
    if (mark) Object.assign(mark, { follows: leader, paint: !known })
  }
}

export function streetRules(network, marks = {}, leftTurns = null) {
  const { nodes, routes } = streetGraph(network.segments)
  const planLeftTurn = leftTurns ? leftTurnPlan(leftTurns, routes) : () => null
  const rings = roundabouts(network.segments)
  const groups = junctions(nodes)
  const features = mapFeatures(network, marks, groups)
  const controls = []
  function place(edge, center, position, type, axis, offset, crossName, paint) {
    const { s } = edge
    const mark = {
      ...position,
      s,
      dx: edge.dx,
      dz: edge.dz,
      yaw: Math.atan2(edge.dx, -edge.dz),
      width: s.width,
      oneWay: s.oneWay,
      road: s.road,
      limit: s.limit,
      type,
      axis,
      offset,
      crossName,
      paint,
      center,
      t: along(s, position),
    }
    if (type !== 'exit') {
      mark.post = roadside(network, mark, type === 'bump' ? -9 : -1.65)
      if (mark.post === null) return
      if (type === 'light') {
        const plan = crossName && planLeftTurn(edge)
        if (plan) {
          mark.leftTurn = plan.kind
          mark.turning = { from: edge, to: plan.turn }
          if (plan.kind === 'exclusive') edge.leftTurn = plan.turn
        }
      }
      if (crossName && along(edge, position) > 40 && type !== 'yield' && type !== 'bump') {
        const candidate = roadside(network, mark, -30)
        if (
          candidate > 0 &&
          !controls.some((c) => c.postLimit && distance(mark, c) < 65 && dot(mark, c) > 0.8)
        )
          mark.postLimit = candidate
      }
    }
    controls.push(mark)
    s.marks.push(mark)
    return mark
  }
  for (const group of groups) {
    const { approaches, major, features: local, offset } = group
    let signed = false
    const lights = local.some((p) => p.tag === 'traffic_signals')
    for (const e of approaches) {
      const other = approaches
        .filter((a) => Math.abs(dot(e, a)) < 0.82)
        .sort((a, b) => b.s.width - a.s.width)[0]
      if (!other) continue
      const incoming = !e.s.oneWay || e.s.oneWay === e.sign
      const axis = Number(Math.abs(dot(e, major)) < 0.72)
      const source = (tag) =>
        local.find(
          (p) =>
            !p.used &&
            p.tag === tag &&
            (!p.direction || p.direction === e.sign) &&
            (p.s.road === e.s.road || (p.s.name && p.s.name === e.s.name)) &&
            Math.abs(across(e, p)) < 1.75 &&
            along(e, p) <= e.length + 0.25,
        )
      const crossing = source('crossing')
      const stop = source('stop'),
        giveWay = source('give_way')
      const circulating = rings.has(e.s.road)
      const entering = !circulating && approaches.some((a) => rings.has(a.s.road))
      const control =
        incoming &&
        !circulating &&
        (stop ? 'stop' : giveWay || entering ? 'yield' : lights ? 'light' : null)
      if (!control && !crossing) continue
      const setback = other.s.width + 2.15
      const adequate = crossing && e.length - along(e, crossing.position) >= other.s.width + 1.35
      const pos = adequate ? crossing.position : point(e, e.length - setback)
      if (!crossing && (stop || giveWay) && e.length - along(e, (stop || giveWay).position) > setback + 2) {
        Object.assign(pos, point(e, along(e, (stop || giveWay).position) + 2))
      }
      const paint = !!crossing && distance(pos, crossing) < 5
      if (!control && !paint) continue
      if (crossing) crossing.used = true
      const type = control || (incoming ? 'cross' : 'exit')
      const mark = place(e, e.to, pos, type, axis, offset, other.s.name, paint)
      if (mark && type !== 'exit' && other.s.name && e.s.name !== other.s.name) {
        if (type === 'light') mark.crossStreet = other.s
        if (namePlates(network, e, mark, other.s)) signed = true
      }
    }
    if (signed) continue
    for (const e of approaches) {
      if (!e.s.name) continue
      const other = approaches.find((a) => a.s.name && a.s.name !== e.s.name && Math.abs(dot(e, a)) < 0.82)
      if (!other) continue
      const t = e.length - other.s.width - 1.3
      const offset = roadside(network, { ...e, width: e.s.width }, t)
      if (offset === null) continue
      e.s.streetSigns.push({ ...point(e, t, offset), other: other.s })
      break
    }
  }
  const bySegment = Map.groupBy(routes, (e) => e.s)
  for (const p of features) {
    if (p.group || p.used) continue
    const { s, position } = p
    const type = {
      traffic_signals: 'light',
      crossing: 'cross',
      bump: 'bump',
      stop: 'stop',
      give_way: 'yield',
    }[p.tag]
    if (!type) continue
    const nearby = controls.find(
      (c) =>
        c.type !== 'bump' &&
        distance(position, c) < (c.leftTurn && c.s === s && type === 'light' ? 17 : 13) &&
        Math.abs(dot(s, c)) > 0.86 &&
        Math.abs(across(s, c)) < 2,
    )
    if (nearby && type !== 'bump') {
      if (type === 'cross' && distance(position, nearby) < 5) nearby.paint = true
      continue
    }
    const zebra =
      type === 'light' &&
      features.find(
        (a) => a.tag === 'crossing' && !a.used && a.s.road === s.road && distance(position, a) < 6,
      )
    if (zebra) zebra.used = true
    const pos = zebra ? zebra.position : position

    let paint = type === 'bump' || type === 'cross' || !!zebra
    for (const edge of bySegment.get(s) || []) {
      if (p.direction && p.direction !== edge.sign) continue
      if ((type === 'stop' || type === 'yield') && !p.direction && along(edge, pos) < edge.length / 2)
        continue
      if (!place(edge, pos, pos, type, 0, 25, '', paint)) continue
      paint = false
    }
  }
  for (const m of controls) {
    if (m.type === 'bump' && m.paint) {
      const crossing = controls.find((c) => c.type !== 'bump' && c.paint && distance(c, m) < 1)
      if (crossing) {
        m.raisedCrossing = true
        crossing.raisedCrossing = true
      }
    }
  }
  liftSignalsFromLinks(routes, controls, place)
  synchronize(controls)
  placeSurveyedSignals(network, routes, controls, place)
  for (const m of controls) {
    if (!m.follows) continue
    const { period, offset, axis, arrows } = m.follows
    Object.assign(m, { period, arrows })
    for (const other of controls)
      if (other.type === 'light' && !other.follows && other !== m.follows && distance(other, m) < 30 && Math.abs(dot(other, m.follows)) < 0.72)
        Object.assign(other, { period, offset, arrows, axis: 1 - axis })
  }
  const cells = new Map()
  for (const item of controls) {
    const k = key(item.x, item.z)
    if (!cells.has(k)) cells.set(k, [])
    cells.get(k).push(item)
  }
  function nearby(p) {
    const k = key(p.x, p.z),
      result = []
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) result.push(...(cells.get(k + i * 1000 + j) || []))
    return result
  }
  for (const m of controls) if (m.type === 'light') m.repeater = farSignal(network, m, nearby(m))
  for(const m of controls){
    if(m.type!=='light'||nearby(m).some(other=>other.pedestrians&&distance(other,m)<2.5&&Math.abs(dot(other,m))>.92)) continue
    m.pedestrians=pedestrianPosts(network,m)
  }
  return { routes, controls, nearby }
}

export function sameCrossing(mark, other) {
  return (
    !!mark &&
    !!other &&
    (mark === other ||
      (mark.center === other.center && Math.abs(dot(mark, other)) > 0.9 && distance(mark, other) < 1.6))
  )
}

export function nextControl(actor, controls) {
  let best = 55,
    mark
  for (const c of controls) {
    if (c.type === 'exit' || c.dx * actor.dx + c.dz * actor.dz < 0.81) continue
    const d = -along(c, actor)
    if (d < 0 || d >= best || Math.abs(across(c, actor)) > c.width + 0.45) continue
    best = d
    mark = c
  }
  return { mark, distance: best }
}

export function overBump(car, controls) {
  car.lift = car.ride || 0
  car.pitch = car.ridePitch || 0
  for (const m of controls) {
    if (m.type !== 'bump' || Math.abs(across(m, car)) > m.width) continue
    const t = along(m, car)
    if (Math.abs(t) > 3.1) continue
    const axle = 1.2 * (Math.sin(car.yaw) * m.dx - Math.cos(car.yaw) * m.dz)
    const a = humpHeight(t + axle),
      b = humpHeight(t - axle)
    car.lift += (a + b) / 2
    car.pitch += (a - b) / 2.4
    break
  }
}
