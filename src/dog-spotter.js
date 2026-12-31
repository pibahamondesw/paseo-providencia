import { Vector3 } from 'three'
import { breedOf } from './breeds.js'
import { dogSpot } from './elbow-room.js'
import { isClear } from './mural-spotter.js'
import { elevation } from './terrain.js'

const screen = new Vector3()

export function visibleDog(person, camera, hides, seen) {
  if (!person.dog || person.hidden) return
  const breed = breedOf(person.seed)
  if (seen.includes(breed.name)) return
  const { x, z } = dogSpot(person)
  const eye = camera.position
  if (Math.hypot(x - eye.x, z - eye.z) > 42) return
  const height = (person.ground ?? 0) + breed.height * breed.size
  screen.set(x, elevation(x, z) + height, z).project(camera)
  if (Math.abs(screen.x) > 1 || Math.abs(screen.y) > 1 || Math.abs(screen.z) > 1) return
  if (isClear(eye, [x, z], height, hides)) return breed.name
}
