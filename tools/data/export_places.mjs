import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { streetNetwork, key } from '../../src/drive.js'
import { cityPlaces } from '../../src/places.js'
import { landmarkFootprints } from '../../src/landmarks.js'

const root = new URL('../../', import.meta.url).pathname
const read = (file) => JSON.parse(readFileSync(join(root, 'public', file), 'utf8'))
const [what, output] = process.argv.slice(2)

if (what === 'landmarks') writeFileSync(output, JSON.stringify(landmarkFootprints.map(([, path]) => path)))
if (what === 'doors') {
  const city = read('providencia.json'),
    detail = read('detalle.json')
  const places = cityPlaces(city, streetNetwork(city.roads), detail)
  const ids = new Map(city.buildings.map((building, i) => [building, i]))
  const doors = []
  for (const k of new Set(city.buildings.map(([, path]) => key(...path[0]))))
    for (const house of places.houseOf(k)) {
      const door = places.entrance(house)
      if (door && !house.landmark) doors.push([ids.get(house.house), door.x, door.z, door.wide, door.edge, door.s.name])
    }
  writeFileSync(output, JSON.stringify(doors))
}
