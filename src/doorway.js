import * as T from 'three'
import { wetCoat } from './wetcoat.js'

const doorwayTest = `
  float start = max(-0.6, -0.73 + 0.79 * (carPoint.y - 1.0));
  bool inDoorway = abs(carPoint.x) > 0.3 && carPoint.y > 0.31 && carPoint.y < 1.385
    && carPoint.z > start && carPoint.z < 0.12;
  bool isOpen = (carPoint.x > 0.0 ? openings.y : openings.x) > 0.5;
  if (leafSide == 0.0 ? inDoorway && isOpen : !inDoorway || carPoint.x * leafSide < 0.0) discard;
`

function cutMaterial(material, openings, leafSide) {
  const cut = material.clone()
  cut.color = material.color
  cut.emissive = material.emissive
  cut.onBeforeCompile = (shader) => {
    wetCoat(shader)
    shader.uniforms.openings = openings
    shader.uniforms.leafSide = { value: leafSide }
    shader.vertexShader = shader.vertexShader.replace(
      'void main() {',
      'varying vec3 carPoint;\nvoid main() {\n  carPoint = position;',
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      'void main() {',
      `varying vec3 carPoint;\nuniform vec2 openings;\nuniform float leafSide;\nvoid main() {${doorwayTest}`,
    )
  }
  return cut
}

function bakePlacement(part) {
  part.updateMatrix()
  part.geometry.applyMatrix4(part.matrix)
  part.position.set(0, 0, 0)
  part.rotation.set(0, 0, 0)
  part.updateMatrix()
}

export function doorways(group, shell, parts, { lining, trim }) {
  const openings = { value: new T.Vector2() }
  const originals = new Map()
  const cutOf = (material, side) => {
    const cut = cutMaterial(material, openings, side)
    originals.set(cut, material)
    return cut
  }
  const materials = [...new Set(parts.map((part) => part.material))]
  const variants = (side) => new Map(materials.map((material) => [material, cutOf(material, side)]))
  const leaves = [-1, 1].map((side) => {
    const leafMaterials = variants(side)
    const hinge = new T.Group()
    const leaf = new T.Group()
    hinge.position.set(0.7 * side, 0, -0.6)
    leaf.position.set(-0.7 * side, 0, 0.6)
    hinge.add(leaf)
    group.add(hinge)
    for (const part of parts) {
      const panel = new T.Mesh(part.geometry, leafMaterials.get(part.material))
      panel.receiveShadow = true
      leaf.add(panel)
    }
    const card = new T.Mesh(new T.BoxGeometry(0.02, 0.42, 0.64), trim)
    card.position.set(0.625 * side, 0.64, -0.23)
    leaf.add(card)
    return { side, hinge }
  })
  const shellMaterials = variants(0)
  for (const part of parts) {
    bakePlacement(part)
    part.material = shellMaterials.get(part.material)
  }
  const interior = new T.Mesh(new T.BoxGeometry(1.24, 0.62, 1.5), lining)
  interior.position.set(0, 0.66, -0.05)
  shell.add(interior)
  return {
    update(left, right, shown) {
      openings.value.set(left > 0 ? 1 : 0, right > 0 ? 1 : 0)
      interior.visible = left > 0 || right > 0
      for (const { side, hinge } of leaves) {
        const opening = side < 0 ? left : right
        hinge.visible = shown && opening > 0
        hinge.rotation.y = 1.12 * side * opening
      }
      for (const [cut, original] of originals) cut.reflectivity = original.reflectivity
    },
  }
}
