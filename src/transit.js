import { chooseContinuation } from './junctions.js'
import { along, across, point, distance } from './rules.js'
import { clamp } from './drive.js'
import { stopPole } from './stop-signs.js'

export const isTaxi = (a) =>
  !a.bus && !a.bike && !a.motorcycle && !a.police && !a.model && Math.floor(a.seed) % 6 === 0

export function trafficLane(s, actor, index) {
  if (!s.busMask || s.busLaneOpen || actor.bike || actor.police || isTaxi(actor)) return index
  const count = s.oneWay ? s.lanes : Math.floor(s.lanes / 2)
  const allowed = (i) => !!(s.busMask & (1 << i)) === !!actor.bus
  if (allowed(index)) return index
  for (let d = 1; d < count; d++) {
    if (index + d < count && allowed(index + d)) return index + d
    if (index >= d && allowed(index - d)) return index - d
  }
  return index
}

export function busStops(network, routes, locations) {
  const edges = Map.groupBy(routes, (e) => e.s)
  const stops = []
  for (const [x, z, ref] of locations) {
    const loc = { x, z }
    const s = network.closest(x, z)?.s
    if (!s || s.lanes < 2 || s.length < 12) continue
    const edge = edges.get(s).find((e) => across(e, loc) > 0)
    if (!edge || !edge.next || edge.stop || across(edge, loc) > s.width + 7) continue
    const t = clamp(along(edge, loc), 6, edge.length - 5)
    const pos = point(edge, t, s.width + 1.9)
    if (distance(loc, pos) > 8 || stops.some((stop) => distance(stop, pos) < 22)) continue
    if (
      [-4, 0, 4].some((d) => {
        const p = point(edge, t + d, s.width + 1.9)
        return network.closest(p.x, p.z, null, true).edge < 1.45
      })
    )
      continue
    if (s.marks.some((m) => Math.abs(along(edge, m) - t) < 7)) continue
    const stop = { ...pos, dx: edge.dx, dz: edge.dz, yaw: Math.atan2(edge.dx, -edge.dz), ref, t, edge }
    edge.stop = stop
    s.stops ??= []
    s.stops.push(stop)
    stops.push(stop)
  }
  return stops
}

export function stopDistance(bus, dt) {
  let d = -bus.t
  for (let e = bus.edge; e && d < 45; e = chooseContinuation(e, bus)) {
    if (e.stop && e.stop !== bus.served) {
      const gap = d + e.stop.t
      if (gap >= -0.15) {
        if (gap > 0.15 || bus.speed > 0.3) return Math.max(0, gap)
        bus.dwell = (bus.dwell || 0) + dt
        bus.doors = clamp(Math.min(bus.dwell, 4.5 - bus.dwell) * 2, 0, 1)
        if (bus.dwell < 4.5) return 0
        bus.dwell = 0
        bus.served = e.stop
      }
    }
    d += e.length
  }
  return Infinity
}

export function shelter(batch, stop) {
  const ink = 0x243648,
    red = 0xd63732
  const box = (t, o, y, w, h, l, color) => {
    const p = point(stop, t, o)
    batch.block(p.x, y, p.z, w, h, l, color, stop.yaw)
  }
  box(0, 0.02, 2.58, 2.05, 0.135, 5.48, ink)
  box(0, 0.02, 2.71, 2.14, 0.12, 5.57, red)
  box(0, 0.91, 1.31, 0.08, 1.12, 4.82, 0x78949d)
  box(0, 0.87, 1.42, 0.13, 0.08, 4.82, 0xfff2d5)
  box(0, 0.53, 0.56, 0.52, 0.11, 3.76, 0xd99851)
  for (const side of [-1, 1]) {
    box(side * 2.37, 0.81, 0.12, 0.15, 2.56, 0.14, ink)
    box(side * 1.45, 0.53, 0.12, 0.33, 0.48, 0.12, ink)
    box(side * 2.37, 0.05, 2.36, 1.75, 0.14, 0.12, ink)
  }
  box(stopPole.t, stopPole.o, 0.12, 0.07, 3.12, 0.07, 0x2a2d30)
  for (const t of [-4.8, -2.4, 0, 2.4, 4.8])
    batch.strip(stop, t - 0.79, t + 0.79, -2.26, 0.16, 0.023, 0xffbc38)
}
