import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { elevation } from './terrain.js'
import { randomSource } from './drive.js'

export const replacedBuildings = new Set([53, 58, 918, 2503, 15861])

const tower = { x: 298, z: -1117, yaw: 0.26 }
export const landmarkFootprints = [
  [
    300,
    [
      [-27, -27],
      [27, -27],
      [27, 27],
      [-27, 27],
    ].map(([a, b]) => [
      tower.x + a * Math.cos(tower.yaw) - b * Math.sin(tower.yaw),
      tower.z + a * Math.sin(tower.yaw) + b * Math.cos(tower.yaw),
    ]),
  ],
]

const bronze = 0x4e5a48,
  stone = 0xcfc7b8,
  granite = 0x8d8a86,
  marble = 0xf1eee6,
  steel = 0xb9c2c9,
  rust = 0x8d4a2c

function sculptor() {
  const pieces = []
  const matrix = new T.Matrix4(),
    euler = new T.Euler(),
    turn = new T.Quaternion()
  function piece(geometry, color, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], scale = [1, 1, 1]) {
    const part = (geometry.index ? geometry.toNonIndexed() : geometry).clone()
    part.deleteAttribute('uv')
    part.applyMatrix4(
      matrix.compose(
        new T.Vector3(x, y, z),
        turn.setFromEuler(euler.set(rx, ry, rz)),
        new T.Vector3(...scale),
      ),
    )
    const tone = new T.Color(color)
    const { count } = part.attributes.position
    part.setAttribute(
      'color',
      new T.BufferAttribute(
        Float32Array.from({ length: count * 3 }, (_, i) => [tone.r, tone.g, tone.b][i % 3]),
        3,
      ),
    )
    pieces.push(part)
  }
  const box = (color, x, y, z, w, h, d, turnTo) => piece(new T.BoxGeometry(w, h, d), color, [x, y, z], turnTo)
  const ball = (color, x, y, z, w, h = w, d = w) =>
    piece(new T.SphereGeometry(1, 14, 10), color, [x, y, z], undefined, [w, h, d])
  const drum = (color, x, y, z, top, bottom, h, sides = 14, turnTo) =>
    piece(new T.CylinderGeometry(top, bottom, h, sides), color, [x, y, z], turnTo)
  const tube = (color, points, radius, sides = 7) =>
    piece(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        points.length * 6,
        radius,
        sides,
      ),
      color,
    )
  return { pieces, piece, box, ball, drum, tube }
}

function standing(s, color, base, size, pose = 'calm') {
  const at = (x, y, z) => [x * size, base + y * size, z * size]
  const limb = (a, b, r) =>
    s.tube(color, [at(...a), at(...a.map((v, i) => (v + b[i]) / 2)), at(...b)], r * size, 6)
  limb([0.09, 0.9, 0], [0.1, 0.05, -0.04], 0.09)
  limb([-0.09, 0.9, 0], [-0.12, 0.05, 0.08], 0.09)
  s.piece(
    new T.CylinderGeometry(0.21 * size, 0.15 * size, 0.6 * size, 10),
    color,
    at(0, 1.2, 0),
    undefined,
    [1, 1, 0.62],
  )
  s.ball(color, ...at(0, 1.68, 0), 0.115 * size, 0.15 * size, 0.125 * size)
  limb([0.2, 1.43, 0], pose === 'raised' ? [0.36, 2.02, -0.1] : [0.28, 0.86, -0.08], 0.06)
  limb([-0.2, 1.43, 0], pose === 'calm' ? [-0.2, 1, -0.22] : [-0.34, 0.95, 0.02], 0.06)
  s.piece(
    new T.CylinderGeometry(0.2 * size, 0.27 * size, 0.85 * size, 10, 1, true, -1.2, 2.4),
    color,
    at(0, 0.95, 0.05),
  )
}

function pedestal(s, width, height, color = stone) {
  s.box(granite, 0, 0.1, 0, width * 1.5, 0.2, width * 1.5)
  s.box(color, 0, 0.2 + height / 2, 0, width, height, width)
  s.box(color, 0, 0.2 + height, 0, width * 1.14, 0.1, width * 1.14)
  return height + 0.25
}

const forms = {
  bust(s) {
    const y = pedestal(s, 0.55, 1.35)
    s.ball(bronze, 0, y + 0.5, 0, 0.15, 0.2, 0.17)
    s.piece(new T.CylinderGeometry(0.13, 0.3, 0.32, 10), bronze, [0, y + 0.18, 0], undefined, [1, 1, 0.6])
  },
  statue(s, seed) {
    const y = pedestal(s, 1, 1.9)
    standing(s, seed % 3 < 1 ? marble : bronze, y, 1.35, seed % 2 < 1 ? 'raised' : 'calm')
  },
  sculpture(s, seed) {
    const kind = Math.floor(seed) % 5
    s.box(granite, 0, 0.12, 0, 2.2, 0.24, 2.2)
    if (kind === 0) {
      s.piece(new T.TorusGeometry(1.1, 0.22, 10, 30), rust, [0, 1.6, 0], [0, 0.4, 0])
      s.ball(rust, 0.5, 2.5, 0, 0.36)
    } else if (kind === 1) {
      for (let i = 0; i < 6; i++)
        s.box(i % 2 ? 0xc43c2e : 0xd9552f, Math.sin(i) * 0.3, 0.5 + i * 0.5, 0, 1.2 - i * 0.13, 0.42, 0.5, [
          0,
          i * 0.5,
          0.1 * i,
        ])
    } else if (kind === 2) {
      s.piece(new T.TorusKnotGeometry(0.75, 0.17, 64, 8, 2, 3), steel, [0, 1.6, 0])
    } else if (kind === 3) {
      for (const [x, h] of [
        [-0.6, 2.6],
        [0, 3.4],
        [0.6, 2.1],
      ])
        s.box(stone, x, 0.2 + h / 2, x * 0.4, 0.42, h, 0.5, [0, x, x * 0.08])
    } else {
      s.ball(marble, 0, 1.2, 0, 0.9, 1, 0.6)
      s.ball(marble, 0.1, 2.35, 0.1, 0.5, 0.6, 0.45)
    }
  },
  installation(s) {
    for (let i = 0; i < 5; i++)
      s.piece(
        new T.TorusGeometry(0.9 + i * 0.16, 0.05, 6, 28),
        [0xe4586a, 0xf4c542, 0x3c9dc2, 0x7cb342, 0x8e5ab0][i],
        [0, 1.6, -0.8 + i * 0.4],
        [0, 0, i * 0.4],
      )
    s.box(granite, 0, 0.08, 0, 2.4, 0.16, 2.4)
  },
}

const famous = {
  'Jinete con corneta'(s) {
    const clay = 0xb0583a
    s.box(clay, 0.25, 1.35, 0, 0.55, 2.8, 0.45, [0, 0, 0.17])
    s.box(clay, 0, 2.78, 0, 2.7, 0.14, 0.7)
    s.ball(clay, 0.05, 4.05, 0, 0.95, 0.42, 0.36)
    s.tube(clay, [[-0.7, 4.2, 0], [-1.05, 4.75, 0], [-1.2, 5.05, 0]], 0.22)
    s.ball(clay, -1.42, 4.98, 0, 0.36, 0.17, 0.15)
    s.tube(clay, [[0.95, 4.2, 0], [1.3, 4.05, 0], [1.6, 3.95, 0]], 0.1)
    for (const [x, bend, z] of [[-0.6, -0.5, 0.2], [-0.45, 0.15, -0.2], [0.65, 0.3, 0.2], [0.8, -0.1, -0.2]])
      s.tube(clay, [[x, 3.9, z], [x + bend, 3.4, z], [x + bend * 0.5, 2.85, z]], 0.12)
    s.piece(new T.CylinderGeometry(0.24, 0.19, 0.85, 10), clay, [0, 4.85, 0])
    s.ball(clay, -0.04, 5.45, 0, 0.17, 0.2, 0.17)
    s.piece(new T.CylinderGeometry(0.2, 0.24, 0.1, 12), clay, [-0.05, 5.62, 0])
    for (const z of [-0.27, 0.27]) s.tube(clay, [[0, 4.5, z], [-0.25, 4.1, z * 1.4], [-0.1, 3.65, z * 1.4]], 0.11)
    s.tube(clay, [[0, 5.15, 0.24], [-0.4, 5.2, 0.3], [-0.42, 5.42, 0.08]], 0.07)
    s.tube(clay, [[-0.2, 5.42, 0], [-0.6, 5.5, 0], [-0.95, 5.55, 0]], 0.05)
    s.drum(clay, -1, 5.56, 0, 0.05, 0.16, 0.2, 12, [0, 0, -1.6])
  },
  'Mano Abierta'(s) {
    const skin = 0xb98f6b
    s.ball(skin, 0, 0.7, 0, 1.5, 0.75, 1.1)
    const fingers = [
      [-1.1, 2.6],
      [-0.45, 3.4],
      [0.2, 3.6],
      [0.82, 3.1],
    ]
    for (const [x, h] of fingers)
      s.tube(
        skin,
        [
          [x * 0.75, 0.6, 0],
          [x, h * 0.55, -0.12],
          [x * 1.12, h, 0.18],
        ],
        0.29,
        9,
      )
    s.tube(
      skin,
      [
        [1.1, 0.5, 0.2],
        [1.8, 1.2, 0],
        [2, 2, -0.1],
      ],
      0.31,
      9,
    )
  },
  Semillas(s) {
    for (const [x, z, r, color] of [
      [0, 0, 1.15, rust],
      [2.2, 0.8, 0.8, 0xa65f35],
      [-1.9, 1.1, 0.65, 0x74391f],
      [0.8, 2.3, 0.5, rust],
    ]) {
      s.ball(color, x, r * 0.8, z, r * 0.72, r, r * 0.72)
      for (let i = 0; i < 6; i++)
        s.piece(
          new T.TorusGeometry(r, 0.035, 5, 24),
          0x3d2114,
          [x, r * 0.8, z],
          [0, (i * Math.PI) / 6, 0],
          [0.74, 1.02, 0.74],
        )
    }
  },
  Unidos(s) {
    for (const side of [-1, 1])
      s.tube(
        side > 0 ? 0xc7372c : 0xd9d4c8,
        [
          [side * 1.3, 0, 0],
          [side * 1.2, 2, 0.2],
          [side * 0.2, 3.4, 0],
          [-side * 0.8, 4.4, -0.2],
        ],
        0.24,
        9,
      )
  },
  Emprendimiento(s) {
    for (let i = 0; i < 9; i++)
      s.box(
        i % 2 ? 0xc7372c : 0xd8d8d4,
        Math.sin(i * 0.5) * 0.7,
        0.45 + i * 0.85,
        Math.cos(i * 0.5) * 0.7,
        1.7 - i * 0.12,
        0.26,
        0.5,
        [0, i * 0.5, 0.35],
      )
    s.drum(steel, 0, 4, 0, 0.13, 0.2, 8)
  },
  Espiral(s) {
    s.tube(
      0x2f4f78,
      Array.from({ length: 22 }, (_, i) => [
        Math.cos(i * 0.6) * (2.2 - i * 0.08),
        0.2 + i * 0.19,
        Math.sin(i * 0.6) * (2.2 - i * 0.08),
      ]),
      0.14,
      8,
    )
  },
  'Nemesio Antúnez Zañartu'(s) {
    s.box(granite, 0, 0.15, 0, 3, 0.3, 1.6)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++)
        s.box(
          (i + j) % 2 ? 0x22252a : 0xf0ece0,
          -1.05 + i * 0.7,
          0.65 + j * 0.7,
          0.08 * Math.sin(i + j),
          0.66,
          0.66,
          0.2,
        )
  },
  'Oda a la ciclovía'(s) {
    for (const x of [-1.15, 1.15]) s.piece(new T.TorusGeometry(0.95, 0.07, 8, 36), 0xc7372c, [x, 1.15, 0])
    s.tube(
      0xc7372c,
      [
        [-1.15, 1.15, 0],
        [-0.5, 2.2, 0],
        [0.75, 2.3, 0],
        [1.15, 1.15, 0],
      ],
      0.07,
    )
    s.tube(
      0xc7372c,
      [
        [-0.5, 2.2, 0],
        [-0.1, 1.1, 0],
        [0.75, 2.3, 0],
      ],
      0.07,
    )
    s.box(0x1c1e22, -0.6, 2.4, 0, 0.5, 0.1, 0.25)
  },
  Moai(s) {
    const tuff = 0x77706a
    s.box(granite, 0, 0.2, 0, 2.6, 0.4, 1.8)
    s.piece(new T.CylinderGeometry(0.62, 0.8, 2.1, 10), tuff, [0, 1.4, 0], undefined, [1, 1, 0.66])
    s.box(tuff, 0, 3.15, -0.04, 0.95, 1.7, 0.85)
    s.box(tuff, 0, 3.62, -0.5, 0.98, 0.2, 0.22)
    s.box(tuff, 0, 3.15, -0.56, 0.26, 0.85, 0.26)
    s.box(tuff, 0, 2.55, -0.5, 0.5, 0.13, 0.12)
    for (const side of [-1, 1]) s.box(tuff, side * 0.53, 3.1, 0, 0.12, 1.1, 0.3)
  },
  'Llama Andina'(s) {
    const tones = [0xd9552f, 0x2f7fb0, 0xf4c542, 0x4f9a5a]
    const random = randomSource(4)
    const patch = (x, y, z, w, h, d) => {
      for (let i = 0; i < 9; i++)
        s.box(
          tones[Math.floor(random() * 4)],
          x + (random() - 0.5) * w,
          y + (random() - 0.5) * h,
          z + (random() - 0.5) * d,
          w * 0.5,
          h * 0.5,
          d * 0.5,
          [random(), random(), random()],
        )
    }
    patch(0, 2.2, 0, 1, 1.1, 2.2)
    patch(0, 3.5, -1.2, 0.5, 2, 0.5)
    patch(0, 4.6, -1.5, 0.5, 0.5, 0.8)
    for (const x of [-0.35, 0.35]) for (const z of [-0.8, 0.8]) s.drum(0x4a3a32, x, 0.9, z, 0.14, 0.11, 1.8)
    for (const x of [-0.16, 0.16]) s.box(0xf4c542, x, 5.1, -1.35, 0.1, 0.5, 0.1)
  },
  'Cóndor Andino'(s) {
    s.drum(granite, 0, 1.4, 0, 0.6, 0.9, 2.8, 8)
    s.ball(0x1f2227, 0, 3.2, 0, 0.35, 0.35, 0.8)
    s.ball(0xe9e6de, 0, 3.4, -0.62, 0.24, 0.16, 0.2)
    for (const side of [-1, 1])
      s.piece(
        new T.BoxGeometry(2.4, 0.07, 0.8),
        0x1f2227,
        [side * 1.3, 3.7, 0.1],
        [0, side * 0.15, side * 0.42],
      )
  },
  STGO(s) {
    const letter = (x, strokes) =>
      strokes.forEach(([a, b, w, h]) => s.box(0xc7372c, x + a, 0.3 + b, 0, w, h, 0.5))
    letter(-3.1, [
      [0, 1.9, 1.2, 0.3],
      [0, 1, 1.2, 0.3],
      [0, 0.1, 1.2, 0.3],
      [-0.45, 1.45, 0.3, 0.8],
      [0.45, 0.55, 0.3, 0.8],
    ])
    letter(-1.1, [
      [0, 1.9, 1.4, 0.3],
      [0, 0.95, 0.32, 1.9],
    ])
    letter(1, [
      [0, 1.9, 1.2, 0.3],
      [0, 0.1, 1.2, 0.3],
      [-0.45, 1, 0.3, 1.8],
      [0.45, 0.5, 0.3, 0.9],
      [0.25, 0.95, 0.6, 0.28],
    ])
    letter(3.1, [
      [0, 1.9, 1.2, 0.3],
      [0, 0.1, 1.2, 0.3],
      [-0.45, 1, 0.3, 1.8],
      [0.45, 1, 0.3, 1.8],
    ])
  },
  'Monumento Los Leones de Providencia'(s) {
    for (const side of [-1, 1]) {
      const x = side * 2.4
      s.box(stone, x, 0.6, 0, 1.3, 1.2, 2.6)
      s.ball(bronze, x, 1.75, 0.2, 0.42, 0.45, 1.05)
      s.ball(bronze, x, 2.25, -0.75, 0.46, 0.5, 0.42)
      s.ball(bronze, x, 2.3, -1.08, 0.27, 0.28, 0.28)
      s.ball(bronze, x, 2.18, -1.34, 0.15, 0.13, 0.14)
      for (const leg of [-1, 1])
        s.tube(
          bronze,
          [
            [x + leg * 0.25, 1.7, -0.5],
            [x + leg * 0.27, 1.35, -0.85],
            [x + leg * 0.27, 1.3, -1.2],
          ],
          0.13,
        )
      s.tube(
        bronze,
        [
          [x, 1.7, 1.2],
          [x + 0.4, 1.35, 1.3],
          [x + 0.5, 1.3, 0.8],
        ],
        0.06,
      )
    }
  },
  'Virgen de la Inmaculada Concepción'(s) {
    s.drum(0xd6d0c2, 0, 1, 0, 8, 9, 2, 24)
    s.drum(0xe4dfd2, 0, 5, 0, 3.4, 4.6, 6.4, 16)
    s.drum(0xe4dfd2, 0, 8.6, 0, 3.8, 3.6, 0.8, 16)
    s.drum(marble, 0, 13, 0, 1.15, 2.5, 8.4, 14)
    s.drum(marble, 0, 18.4, 0, 0.9, 1.5, 3.2, 12)
    s.ball(marble, 0, 21, 0, 0.75, 0.95, 0.78)
    s.ball(marble, 0, 20.6, 0.35, 0.95, 1.35, 0.7)
    for (const side of [-1, 1])
      s.tube(
        marble,
        [
          [side * 0.9, 19.4, 0],
          [side * 2, 17.9, -0.7],
          [side * 2.5, 17.6, -2],
        ],
        0.36,
      )
    s.piece(new T.TorusGeometry(1.25, 0.07, 6, 30), 0xe6c65c, [0, 21.6, 0.1])
  },
  'Obelisco al Presidente Balmaceda'(s) {
    s.box(stone, 0, 0.6, 0, 9, 1.2, 9)
    s.box(stone, 0, 1.8, 0, 5, 1.4, 5)
    s.piece(new T.CylinderGeometry(1.1, 1.9, 22, 4), 0xded7c8, [0, 13.4, 0], [0, Math.PI / 4, 0])
    s.piece(new T.ConeGeometry(1.1, 1.8, 4), 0xded7c8, [0, 25.3, 0], [0, Math.PI / 4, 0])
    const start = s.pieces.length
    standing(s, bronze, 2.5, 2.1)
    for (const part of s.pieces.slice(start)) part.translate(0, 0, -3)
  },
  'Fuente Alemana'(s) {
    s.drum(stone, 0, 0.35, 0, 9, 9.4, 0.7, 30)
    s.drum(0x57a6b4, 0, 0.66, 0, 8.4, 8.4, 0.12, 30)
    s.ball(granite, 0, 1.2, 0, 3.4, 1.4, 2.4)
    s.piece(
      new T.SphereGeometry(1, 14, 8, 0, 7, Math.PI / 2, Math.PI / 2),
      bronze,
      [0, 3.4, 0],
      [0, 0.4, 0],
      [1.4, 1.5, 4.2],
    )
    s.drum(bronze, 0, 4.6, 0.6, 0.09, 0.12, 4)
    const start = s.pieces.length
    standing(s, bronze, 3.4, 1.7, 'raised')
    for (const part of s.pieces.slice(start)) part.translate(0, 0, -1.6)
  },
  'Monumento al Genio de la Libertad'(s) {
    const y = pedestal(s, 2.2, 4.2, marble)
    standing(s, bronze, y, 1.9, 'raised')
    for (const side of [-1, 1])
      s.piece(
        new T.BoxGeometry(1.5, 2.2, 0.08),
        bronze,
        [side * 0.9, y + 3, 0.45],
        [0, side * 0.5, -side * 0.5],
      )
    s.ball(bronze, -2, 1.1, -2.1, 0.5, 0.6, 1.1)
  },
}

function blades(s) {
  for (const [side, height] of [
    [-1, 34],
    [0, 42],
    [1, 30],
  ]) {
    const points = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8
      return [side * 3 + t * t * 9 - 4, t * height, side * 1.4 * (1 - t)]
    })
    s.tube(0xd6dde2, points, 0.55, 5)
  }
  s.box(stone, 0, 0.4, 0, 22, 0.8, 14)
}

function palace(s) {
  const cream = 0xf3e6c9,
    white = 0xfbf7ec,
    glass = 0x33424d,
    tile = 0x6f5a52
  const w = 21,
    d = 17
  s.box(0xcfc3aa, 0, 0.5, 0, w + 0.6, 1, d + 0.6)
  s.box(cream, 0, 5.6, 0, w, 9.4, d)
  s.box(white, 0, 5.7, 0, w + 0.5, 0.3, d + 0.5)
  s.box(white, 0, 10.4, 0, w + 1.1, 0.5, d + 1.1)
  s.box(tile, 0, 11.4, 0.4, w - 5, 1.7, d - 5)
  s.box(tile, 0, 12.5, 0.4, w - 8, 1, d - 8)
  for (const [x, z, yaw, length] of [
    [0, -d / 2 - 0.35, 0, w],
    [0, d / 2 + 0.35, 0, w],
    [-w / 2 - 0.35, 0, Math.PI / 2, d],
    [w / 2 + 0.35, 0, Math.PI / 2, d],
  ]) {
    const along = (t, y, out = 0) => [
      x + Math.cos(yaw) * t + Math.sin(yaw) * out * Math.sign(x || 1),
      y,
      z - Math.sin(yaw) * t + Math.cos(yaw) * out * Math.sign(z || 1),
    ]
    s.box(white, ...along(0, 11.5), length + 0.8, 0.16, 0.3, [0, yaw, 0])
    for (let t = -length / 2; t <= length / 2; t += 0.62)
      s.drum(white, ...along(t, 11.05), 0.09, 0.13, 0.8, 6)
    const bays = Math.floor(length / 3)
    for (let i = 0; i < bays; i++) {
      const t = (i - (bays - 1) / 2) * 3
      for (const [y, h] of [
        [3.1, 2.7],
        [7.9, 2.8],
      ]) {
        s.box(white, ...along(t, y, -0.22), 1.75, h + 0.5, 0.34, [0, yaw, 0])
        s.box(glass, ...along(t, y, -0.06), 1.25, h, 0.14, [0, yaw, 0])
        s.piece(
          new T.CylinderGeometry(0.625, 0.625, 0.14, 14, 1, false, 0, Math.PI),
          glass,
          along(t, y + h / 2, -0.06),
          [Math.PI / 2, 0, yaw ? 0 : 0],
        )
        s.box(white, ...along(t, y, 0.02), 0.07, h, 0.1, [0, yaw, 0])
        if (y > 5) s.box(white, ...along(t, y - h / 2 - 0.1, 0.25), 1.9, 0.18, 0.7, [0, yaw, 0])
      }
    }
  }
  const front = -d / 2 - 2.1
  s.box(0xcfc3aa, 0, 0.45, front, 9, 0.9, 4)
  for (let i = 0; i < 4; i++) s.box(0xd9cdb3, 0, 0.8 - i * 0.2, front - 2.1 - i * 0.34, 6.4, 0.2, 0.36)
  for (const x of [-3.9, -1.5, 1.5, 3.9]) {
    s.drum(white, x, 3.1, front - 1.4, 0.26, 0.32, 4.4, 14)
    s.box(white, x, 5.35, front - 1.4, 0.85, 0.2, 0.85)
    s.box(white, x, 0.98, front - 1.4, 0.85, 0.2, 0.85)
  }
  s.box(white, 0, 5.7, front, 9, 0.5, 4)
  for (let x = -4.2; x <= 4.2; x += 0.5) s.drum(white, x, 6.3, front - 1.8, 0.08, 0.11, 0.7, 6)
  s.box(white, 0, 6.7, front - 1.8, 8.8, 0.13, 0.28)
  s.drum(0xdde2e6, 0, 15.5, -4, 0.06, 0.09, 6, 8)
  s.box(0xf5f5f5, 0.95, 17.75, -4, 1.8, 0.6, 0.03)
  s.box(0xc9252b, 0.95, 17.15, -4, 1.8, 0.6, 0.035)
  s.box(0x22438f, 0.38, 17.75, -4, 0.66, 0.6, 0.05)
}

function basilica(s) {
  const ochre = 0xe2b878,
    white = 0xf6efdf,
    roof = 0x8d5542,
    glass = 0x39434d
  s.box(ochre, 0, 7, 8, 17, 14, 46)
  s.piece(new T.CylinderGeometry(10.8, 10.8, 46.6, 3), roof, [0, 15.9, 8], [-Math.PI / 2, 0, 0], [1, 1, 0.35])
  s.piece(
    new T.CylinderGeometry(7.4, 7.4, 36.4, 3),
    roof,
    [0, 13.3, 16],
    [-Math.PI / 2, 0, Math.PI / 2],
    [1, 1, 0.35],
  )
  s.box(ochre, 0, 6, 16, 36, 12, 12)
  s.piece(new T.CylinderGeometry(6.4, 6.8, 5, 18), white, [0, 18.5, 16])
  s.piece(new T.SphereGeometry(6.4, 20, 12, 0, 7, 0, Math.PI / 2), 0x8aa3a0, [0, 21, 16])
  s.drum(white, 0, 28.4, 16, 0.9, 1.1, 2.6, 10)
  s.piece(new T.ConeGeometry(1.1, 1.8, 10), 0x8aa3a0, [0, 30.6, 16])
  for (let i = 0; i < 12; i++)
    s.box(glass, Math.sin(i * 0.5236) * 6.7, 18.6, 16 + Math.cos(i * 0.5236) * 6.7, 1.1, 2.8, 0.3, [
      0,
      i * 0.5236,
      0,
    ])
  s.box(white, 0, 8, -15.6, 20, 16, 2.6)
  for (const x of [-8.2, -4.6, 4.6, 8.2]) {
    s.drum(ochre, x, 4.4, -17.3, 0.5, 0.58, 8, 12)
    s.drum(ochre, x, 12.2, -17.2, 0.42, 0.5, 6, 12)
  }
  s.box(white, 0, 8.7, -17.2, 20.6, 0.7, 2.4)
  s.box(white, 0, 15.7, -17, 20.6, 0.7, 2.2)
  s.piece(
    new T.CylinderGeometry(0.05, 8.4, 4.4, 4),
    white,
    [0, 18.2, -16.2],
    [0, Math.PI / 4, 0],
    [1.35, 1, 0.22],
  )
  s.box(0x4b2f20, 0, 3.2, -17, 3.4, 6, 0.5)
  s.piece(
    new T.CylinderGeometry(1.7, 1.7, 0.5, 18, 1, false, 0, Math.PI),
    0x4b2f20,
    [0, 6.2, -17],
    [Math.PI / 2, 0, 0],
  )
  s.piece(new T.CylinderGeometry(1.5, 1.5, 0.4, 22), glass, [0, 12.2, -17], [Math.PI / 2, 0, 0])
  for (const side of [-1, 1]) {
    const x = side * 8.2
    s.box(ochre, x, 19.5, -14.6, 4.6, 8, 4.6)
    for (const z of [-17, -12.2]) s.box(glass, x, 19.8, z, 1.6, 4, 0.2)
    s.box(white, x, 23.7, -14.6, 5.4, 0.6, 5.4)
    s.piece(
      new T.SphereGeometry(2.3, 14, 8, 0, 7, 0, Math.PI / 2),
      0x8aa3a0,
      [x, 24, -14.6],
      undefined,
      [1, 1.3, 1],
    )
    s.drum(white, x, 27.8, -14.6, 0.08, 0.08, 2.2, 6)
    s.box(white, x, 28.4, -14.6, 1, 0.16, 0.16)
    for (let i = 0; i < 6; i++) s.box(glass, side * 8.55, 8, -8 + i * 6.4, 0.2, 5, 1.8)
  }
}

function curtainWall(columns, rows, tint) {
  const size = 512
  const canvases = ['face', 'lights'].map(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    return canvas
  })
  const [face, lights] = canvases.map((canvas) => canvas.getContext('2d'))
  const random = randomSource(columns * 31 + rows)
  lights.fillStyle = '#000'
  lights.fillRect(0, 0, size, size)
  const w = size / columns,
    h = size / rows
  const base = new T.Color(tint)
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const tone = base.clone().multiplyScalar(0.82 + random() * 0.3)
      face.fillStyle = '#' + tone.getHexString()
      face.fillRect(i * w, j * h, w, h)
      face.fillStyle = '#dfeaf055'
      face.fillRect(i * w, j * h, w, 1.5)
      face.fillStyle = '#e9f2f666'
      face.fillRect(i * w, j * h, 1.2, h)
      if (random() < 0.34) {
        lights.fillStyle = random() < 0.7 ? '#ffdca0' : '#cfe6ff'
        lights.fillRect(i * w + 1.5, j * h + 2, w - 3, h - 4)
      }
    }
  return canvases.map((canvas) => {
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 8
    return map
  })
}

function skylineMaterial(options) {
  const material = new T.MeshPhongMaterial({
    emissive: 0,
    shininess: 80,
    specular: 0x8c9aa5,
    side: T.DoubleSide,
    ...options,
  })
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <fog_fragment>',
      'float haze=1.-exp(-pow(fogDensity*.2*vFogDepth,2.));gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,haze);',
    )
  }
  return material
}

function extrude(rings, repeat) {
  const positions = [],
    uv = [],
    indices = []
  const sides = rings[0].points.length
  for (const { y, points } of rings) {
    let around = 0
    for (let i = 0; i <= sides; i++) {
      const [x, z] = points[i % sides]
      if (i) around += Math.hypot(x - points[i - 1][0], z - points[i - 1][1])
      positions.push(x, y, z)
      uv.push(around / repeat[0], y / repeat[1])
    }
  }
  for (let j = 1; j < rings.length; j++)
    for (let i = 0; i < sides; i++) {
      const a = (j - 1) * (sides + 1) + i,
        b = a + sides + 1
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const roundedSquare = (half, radius) =>
  Array.from({ length: 32 }, (_, i) => {
    const corner = Math.floor(i / 8)
    const a = (corner * Math.PI) / 2 + ((i % 8) / 7) * (Math.PI / 2)
    const cx = corner === 0 || corner === 3 ? 1 : -1,
      cz = corner < 2 ? 1 : -1
    return [cx * (half - radius) + Math.cos(a) * radius, cz * (half - radius) + Math.sin(a) * radius]
  })

function skyscrapers(scene) {
  const materials = []
  const raise = (geometry, options, x, z, yaw = 0) => {
    const material = skylineMaterial(options)
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, elevation(x, z), z)
    mesh.rotation.y = yaw
    scene.add(mesh)
    materials.push(material)
    return mesh
  }
  const glazing = (columns, rows, tint, repeat) => {
    const [map, emissiveMap] = curtainWall(columns, rows, tint)
    return { options: { map, emissiveMap }, repeat }
  }
  const costanera = glazing(16, 12, 0x86b4c9, [32, 50])
  const heights = [0, 60, 140, 200, 235, 262, 284, 300]
  const halves = [26.5, 26.2, 25.2, 23.6, 22, 20.4, 18.8, 17.6]
  const rings = heights.map((y, i) => ({ y, points: roundedSquare(halves[i], 3.4 + i * 0.5) }))
  raise(extrude(rings, costanera.repeat), costanera.options, tower.x, tower.z, -tower.yaw)
  const s = sculptor()
  for (const [x, z] of roundedSquare(17.4, 6)) s.box(0xe7f0f3, x, 296, z, 0.5, 20, 0.5)
  for (const y of [286, 293, 300, 306]) {
    const ring = roundedSquare(17.5, 6)
    ring.forEach(([x, z], i) => {
      const [u, v] = ring[(i + 1) % ring.length]
      s.box(0xe7f0f3, (x + u) / 2, y, (z + v) / 2, Math.hypot(u - x, v - z) + 0.2, 0.5, 0.5, [
        0,
        Math.atan2(z - v, u - x),
        0,
      ])
    })
  }
  s.box(0x9db4bd, 0, 283, 0, 30, 4, 30)
  raise(mergeGeometries(s.pieces), { vertexColors: true }, tower.x, tower.z, -tower.yaw)

  const portada = [
    [561.4, -1507.7],
    [581.9, -1501.7],
    [591.1, -1510.8],
    [595.5, -1517.4],
    [600.3, -1530],
    [601.3, -1541.4],
    [609.8, -1577.8],
    [593.1, -1584.1],
    [582.7, -1565.8],
    [576.9, -1567.5],
    [566.2, -1556.5],
    [559.1, -1541.2],
    [557.1, -1527.9],
    [558.9, -1514.2],
  ]
  const center = [581, -1540]
  const titanium = glazing(14, 12, 0x5c7f9c, [30, 44])
  const scaled = (k, shift = 0) => portada.map(([x, z]) => [(x - center[0]) * k + shift, (z - center[1]) * k])
  raise(
    extrude(
      [
        { y: 0, points: scaled(1) },
        { y: 130, points: scaled(1) },
        { y: 170, points: scaled(0.95, 1) },
        { y: 196, points: scaled(0.8, 3) },
        { y: 200, points: scaled(0.05, 4) },
      ],
      titanium.repeat,
    ),
    titanium.options,
    ...center,
  )

  const handset = glazing(9, 12, 0xa9bcc2, [28, 40])
  const yaw = Math.atan2(-27, 11.1)
  const slab = (w, d) => [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ]
  const phone = [-2112, 1136]
  raise(
    extrude(
      [
        { y: 0, points: slab(14, 17) },
        { y: 118, points: slab(14, 17) },
        { y: 118.1, points: slab(12, 15) },
        { y: 132, points: slab(12, 15) },
        { y: 132.1, points: slab(0.1, 0.1) },
      ],
      handset.repeat,
    ),
    handset.options,
    ...phone,
    yaw,
  )
  const antenna = sculptor()
  for (const x of [-14.2, 14.2]) antenna.box(0xe8e4d8, x, 59, 0, 1, 118, 35)
  antenna.box(0xe8e4d8, 0, 121, 0, 30, 3, 36)
  antenna.drum(0xd9dde0, -7, 142, 0, 0.35, 0.9, 24, 8)
  antenna.drum(0xc9252b, -7, 156, 0, 0.2, 0.35, 5, 8)
  raise(mergeGeometries(antenna.pieces), { vertexColors: true }, ...phone, yaw)
  const podium = [
    [-2122.5, 1138.7],
    [-2105.9, 1132],
    [-2104.3, 1135.9],
    [-2127.1, 1145.2],
    [-2120.9, 1160.5],
    [-2002.8, 1112.6],
    [-2022.1, 1064.7],
    [-2028.9, 1072.6],
    [-2031.5, 1066.2],
    [-2087.5, 1088.8],
    [-2086, 1092.4],
    [-2133.6, 1111.7],
  ].map(([x, z]) => [x + 2068, z - 1113])
  raise(
    extrude(
      [
        { y: 0, points: podium },
        { y: 14, points: podium },
      ],
      handset.repeat,
    ),
    handset.options,
    -2068,
    1113,
  )
  return materials
}

const sites = [
  { x: 8.4, z: 586, yaw: 1.91, build: palace },
  { x: -594, z: 70, yaw: 1.02, build: basilica },
  { x: -1406, z: 504, yaw: 0.5, build: blades },
]

export function landmarks(scene, art, network) {
  const glass = skyscrapers(scene)
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  const items = [
    ...sites.map((site) => ({ ...site, range: 620 })),
    ...art
      .filter(([x, z]) => !((network.closest(x, z, null, true)?.edge ?? 9) < 0.6))
      .map(([x, z, name, type]) => {
        const seed = Math.abs(x * 3.7 + z * 1.3) % 100
        const near = network.closest(x, z)
        const yaw = near ? Math.atan2(-near.rx, near.rz) : seed
        const build =
          famous[name] ??
          ((s) => (forms[type] ?? (type === 'monument' ? forms.statue : forms.sculpture))(s, seed))
        return { x, z, yaw, build, range: /Virgen|Obelisco/.test(name) ? 900 : 210 }
      }),
  ]
  return (car, weather) => {
    for (const item of items) {
      const near = Math.hypot(item.x - car.x, item.z - car.z) < item.range
      if (near && !item.mesh) {
        const s = sculptor()
        item.build(s)
        item.mesh = new T.Mesh(mergeGeometries(s.pieces), material)
        item.mesh.position.set(item.x, elevation(item.x, item.z) + 0.1, item.z)
        item.mesh.rotation.y = -item.yaw
        item.mesh.castShadow = item.mesh.receiveShadow = true
        scene.add(item.mesh)
      }
      if (item.mesh) item.mesh.visible = near
    }
    for (const tall of glass) tall.emissive.setScalar(tall.emissiveMap ? weather.dark * 0.85 : 0)
  }
}
