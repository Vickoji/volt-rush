import * as THREE from 'three'

export type PersonKind = 'volt' | 'mira' | 'ren' | 'vale' | 'local'
type Point = [x: number, y: number, z: number]
type Ring = [y: number, rx: number, rz: number, offsetZ?: number, offsetX?: number]
const ink = 0x0b1026,
  navy = 0x152042,
  cobalt = 0x344578,
  cyan = 0x65ffff,
  gold = 0xffc91e,
  ember = 0xe47a0b,
  ivory = 0xfff8ec
const TAU = 2 * Math.PI
const outfit = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
const patch = new THREE.CircleGeometry(1, 20)
patch.rotateX(-Math.PI / 2)
const shadow = new THREE.MeshBasicMaterial({
  color: 0x070924,
  transparent: true,
  opacity: 0.46,
  depthWrite: false,
})

// All dimensions inside a rig are in centimetres. Bake stepped color bands into
// the facets, so the jacket, hair, eyes and trim only need one draw per joint.
class Part {
  private coords: number[] = []
  private colors: number[] = []
  face(color: number, ...points: Point[]) {
    const tint = new THREE.Color(color)
    for (let i = 2; i < points.length; i++) {
      this.coords.push(...points[0], ...points[i - 1], ...points[i])
      for (let j = 0; j < 3; j++) this.colors.push(tint.r, tint.g, tint.b)
    }
  }
  // Interpolate the highlights on the body, leaving the hard armor seams crisp.
  private quad(a: Point, b: Point, c: Point, d: Point, u: THREE.Color, v: THREE.Color) {
    this.coords.push(...a, ...b, ...c, ...a, ...c, ...d)
    this.colors.push(
      u.r,
      u.g,
      u.b,
      u.r,
      u.g,
      u.b,
      v.r,
      v.g,
      v.b,
      u.r,
      u.g,
      u.b,
      v.r,
      v.g,
      v.b,
      v.r,
      v.g,
      v.b,
    )
  }
  shell(color: number, rings: Ring[], sides = 10) {
    const levels = rings.map(([y, w, d, z = 0, x = 0]) =>
      Array.from({ length: sides }, (_, i): Point => {
        const a = (i * TAU) / sides
        return [x + Math.sin(a) * w, y, z - Math.cos(a) * d]
      }),
    )
    this.face(shade(color, 0.48), ...levels[0])
    for (let j = 1; j < levels.length; j++) {
      const [y1, w1, d1] = rings[j - 1],
        [y2, w2, d2] = rings[j]
      const tilt = Math.atan2(w1 + d1 - w2 - d2, 2 * (y2 - y1))
      const tones = levels[j].map((_, i) => {
        const a = (i * TAU) / sides
        const sun = Math.sin(a + 0.35) * Math.cos(tilt) + Math.sin(tilt)
        const shine = 1.15 * Math.pow(Math.max(0, Math.cos(a - 1.2)), 8)
        const gain = 0.72 + sun * 0.27
        const tint = new THREE.Color(color).multiplyScalar(gain + shine * 0.29)
        tint.r += shine * 0.026
        tint.g += shine * 0.018
        tint.b += shine * 0.025
        return tint
      })
      for (let i = 0; i < sides; i++) {
        const k = (i + 1) % sides
        const lo = levels[j - 1],
          hi = levels[j]
        this.quad(lo[i], hi[i], hi[k], lo[k], tones[i], tones[k])
      }
    }
    this.face(color, ...levels.at(-1)!)
  }
  // A faceted directional tuft, with a narrow specular wedge.
  lock(
    base: Point,
    middle: Point,
    tip: Point,
    width: number,
    angle: number,
    color: number,
    streak: number,
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const at = (p: Point, w: number, d: number): Point => [
      p[0] + w * c + d * s,
      p[1],
      p[2] + w * s - d * c,
    ]
    const a = at(base, -width, 0),
      b = at(base, width, 0),
      l = at(middle, -width * 0.68, 0),
      r = at(middle, width * 0.68, 0),
      m = at(middle, 0, width * 0.6)
    this.face(shade(color, 0.58), a, l, m, b)
    this.face(color, b, m, r)
    this.face(shade(color, 0.61), a, b, r, l)
    this.face(color, l, m, tip)
    this.face(shade(color, 0.48), l, r, tip)
    this.face(shade(color, 1.55), m, r, tip)
    this.face(streak, m, at(middle, width * 0.36, width * 0.39), tip)
  }
  mesh() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.coords, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    return new THREE.Mesh(geometry, outfit)
  }
}
function shade(color: number, gain: number) {
  return new THREE.Color(color).multiplyScalar(gain).getHex()
}

interface Palette {
  kind: PersonKind
  skin: number
  hair: number
  jacket: number
  pants: number
  accent: number
}
function palette(kind: PersonKind, seed: number): Palette {
  switch (kind) {
    case 'volt':
      return { kind, skin: 0xf3b584, hair: 0x10183b, jacket: navy, pants: navy, accent: gold }
    case 'mira':
      return { kind, skin: 0xdd936a, hair: 0x15878c, jacket: 0xff3c46, pants: 0x20263a, accent: ivory }
    case 'ren':
      return {
        kind,
        skin: 0xf6c7a3,
        hair: 0xdfe5ff,
        jacket: 0x613998,
        pants: 0x201b45,
        accent: 0xc1ff43,
      }
    case 'vale':
      return { kind, skin: 0xd99c76, hair: 0x242138, jacket: ivory, pants: 0xded8e1, accent: 0xa52b46 }
    case 'local':
      return {
        kind,
        skin: [0xc68961, 0x925e4b, 0xe7b597][seed % 3],
        hair: seed % 4 ? 0x241a30 : 0x9c483b,
        jacket: [0x09a896, 0x784386, 0xff8543, 0x344588, 0xed486a, 0xd4d7e4, 0x312c58][seed % 7],
        pants: seed % 3 ? 0x1c2446 : 0x47619d,
        accent: ivory,
      }
  }
}

function head(p: Part, o: Palette) {
  const { skin, hair, kind } = o
  const bob = kind === 'mira',
    older = kind === 'vale',
    hero = kind === 'volt'
  // Taper the jaw from brow to chin. A slight offset keeps expressions clear.
  p.shell(
    skin,
    [
      [0, 4, 5, -6],
      [4, 9, 8, -4],
      [10, 12, 11.5, -2],
      [17, 12.5, 13.3],
      [23, 12.5, 13],
      [29, 10, 10],
      [30, 6, 5],
    ],
    12,
  )
  p.shell(
    hair,
    [
      [6, 9, 6, 6],
      [14, 14, 10, 5],
      [20, 15, 14, 1],
      [26, 14, 14, 1],
      [31, 10, 11, 1],
      [33, 4, 4],
    ],
    12,
  )
  for (const sign of [-1, 1]) {
    const f = (c: number, ...points: Point[]) =>
      p.face(c, ...points.map(([x, y, z]): Point => [sign * x, y, z]))
    p.shell(
      skin,
      [
        [6, 1, 2, 0, 12 * sign],
        [10, 2.5, 3, 0, 12 * sign],
        [14, 1.5, 2, 0, 12 * sign],
      ],
      6,
    )
    f(shade(skin, 0.56), [1, 13, -13.6], [7.8, 16.5, -11.2], [9, 13, -11], [4, 12, -13.1])
    f(ink, [1.5, 13.4, -13.8], [7.9, 15.2, -11.6], [7, 12.9, -12.2], [4.5, 12.2, -13.3])
    f(ivory, [2.1, 13.4, -13.84], [7.4, 14.3, -11.93], [6, 13, -12.98], [4.4, 12.7, -13.5])
    f(ink, [3.3, 14.1, -13.79], [5.8, 14.4, -13.19], [5.5, 12.7, -13.4], [4.3, 12.4, -13.71])
    f(
      hero ? cyan : bob ? 0x4effb9 : 0x8c451c,
      [3.8, 13.7, -13.78],
      [5, 13.9, -13.61],
      [4.7, 12.9, -13.71],
    )
    f(ink, [1, 15.1, -13.78], [6.1, 17, -12.7], [9, 16, -10.3], [6.8, 15.8, -12.3], [2, 14.6, -13.6])
    f(shade(skin, sign > 0 ? 0.82 : 0.59), [0.15, 15, -13.42], [0.1, 9.3, -15.7], [2, 8.8, -13.4])
    f(shade(skin, 0.52), [0.1, 9.3, -15.7], [1.7, 8.6, -13.4], [0, 8.5, -13.9])
    if (older) {
      f(0x695363, [10, 9, -10], [7, 8.6, -12], [10, 8, -10])
      p.shell(
        0x858497,
        [
          [10, 1, 1, 0, sign * 13],
          [23, 3, 8, 0, sign * 13],
        ],
        6,
      )
    }
    if (bob)
      p.shell(
        gold,
        [
          [4, 1, 1, 0, sign * 14],
          [9, 1, 1, 0, sign * 14],
        ],
        6,
      )
  }

  p.face(0x74313a, [-3.6, 5.6, -12.44], [3.6, 5.7, -12.44], [0.2, 4.9, -13.2])
  if (bob) {
    for (let i = -5; i <= 5; i++) {
      const a = Math.PI + i * 0.48
      const at = (r: number, y: number): Point => [Math.sin(a) * r, y, -Math.cos(a) * r]
      p.lock(at(11, 28), at(16, 13), at(17, 1 + Math.cos(i * 2) * 2), 6, a, hair, 0x76f9df)
    }
  } else if (!older) {
    const sheen = hero ? 0x2b4071 : 0xfaffff
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12
      const r = (dist: number, y: number, s = 0): Point => [
        Math.sin(a + s) * dist,
        y,
        -Math.cos(a + s) * dist,
      ]
      if (i >= 2 && i <= 10) p.lock(r(9, 18), r(14, 14), r(15, 8 + (i % 3) * 2, 0.16), 6, a, hair, sheen)
      p.lock(r(10, 23), r(15, 23), r(16, i % 2 ? 26 : 30, 0.33), 7, a, hair, sheen)
      if (i % 2 === 0) p.lock(r(2, 28), r(10, 32), r(14, 33 + Math.sin(i * 2), 0.44), 7, a, hair, sheen)
    }
    p.lock([-6, 27, 5], [2, 35, 4], [9, 36, 2], 7, Math.PI, hair, sheen)
  } else {
    for (let i = -2; i <= 2; i++)
      p.lock([i * 5, 21, -10], [i * 5, 29, -8], [i * 5 + 3, 34, 6], 5, 0, hair, 0x524c6b)
  }
  if (!older) {
    const highlight = bob ? 0x7dffe3 : hero ? 0x374f83 : 0xffffff
    for (let i = -2; i <= 2; i++) {
      const s = i * 5
      p.lock(
        [s, 28, -9],
        [s - 2, 21, -15 + i * i],
        [s + 3, i % 2 ? 19 : 16, -15 + i * i],
        5,
        i * 0.3,
        hair,
        highlight,
      )
    }
    p.lock([-6, 28, -9], [-12, 19, -10], [-15, 8, -6], 5, -0.8, hair, highlight)
  }
}
function torso(p: Part, o: Palette) {
  const { skin, jacket, accent, kind } = o
  const hero = kind === 'volt',
    casual = kind === 'local',
    heavy = kind === 'ren'
  const width = kind === 'mira' ? 20 : heavy ? 23 : 22
  p.shell(skin, [
    [49, 8, 8],
    [64, 6.5, 7],
  ])
  p.shell(o.pants, [
    [-6, 15, 9],
    [1, 18, 13],
    [12, 15, 11],
  ])
  p.shell(
    jacket,
    [
      [5, heavy ? 21 : 18.5, 13.2],
      [20, heavy ? 21 : 15, 11],
      [37, width, 14],
      [46, width + 1, 14],
      [51, width - 3, 10],
      [55, 11, 9],
    ],
    12,
  )
  if (casual) {
    p.shell(
      skin,
      [
        [58, 6, 7, -2],
        [66, 12, 12, -1],
        [79, 12, 12],
      ],
      8,
    )
    p.shell(
      o.hair,
      [
        [63, 8, 7, 5],
        [75, 13, 13],
        [82, 12, 11],
        [85, 8, 8],
      ],
      8,
    )
    return
  }
  p.shell(ink, [
    [4, 19, 14],
    [10, 19, 14],
  ])
  p.shell(accent, [
    [7, 19.4, 14.4],
    [9, 19.4, 14.4],
  ])
  const f = p.face.bind(p)
  if (hero) {
    // Twin cuirass plates, pinstriped pauldrons, and a lightning insignia.
    for (const side of [-1, 1]) {
      for (const s of [-1, 1]) {
        const panel = (col: number, ...pts: Point[]) =>
          p.face(col, ...pts.map(([x, y, z]): Point => [s * x, y, side * z]))
        panel(cobalt, [1, 45, 14], [22, 47, 6], [19, 34, 10], [6, 28, 14], [1, 29, 15])
        panel(ink, [1, 45, 14.4], [16, 44, 11.5], [11, 35, 13.5], [1, 28, 15.6])
        panel(cyan, [20, 40, 9], [19, 36, 10.5], [10, 29, 14], [11, 31, 14])
        panel(gold, [23, 42, 4], [20, 32, 7], [14, 24, 7], [13, 26, 8])
        for (let i = 0; i < 3; i++) {
          const h = 10 + i * 6
          panel(0x263972, [1, h, 12.6], [13, h + 3, 8.5], [14, h + 7, 8], [1, h + 5, 13.5])
        }
      }
      f(gold, [0, 47, side * 16], [-9, 33, side * 16], [-2, 34, side * 16], [9, 47, side * 16])
      f(gold, [-5, 35, side * 16], [9, 37, side * 16], [-5, 22, side * 16], [0, 33, side * 16])
    }
    p.shell(ember, [
      [44, 12, 15],
      [49, 22, 17],
      [54, 19, 14],
    ])
    p.shell(gold, [
      [46, 13, 16],
      [51, 23, 18],
      [57, 17, 15],
      [59, 12, 12],
    ])
    f(0xfff480, [-16, 56, 12], [13, 49, 17.6], [5, 49, 18.5], [-15, 54, 13.6])
    f(ember, [15, 57, 12], [-17, 51, 14.2], [-10, 51, 17.2], [12, 56, 15.5])
    p.shell(
      gold,
      [
        [47, 5, 4, 15, -13],
        [52, 7, 8, 15, -13],
        [57, 5, 4, 15, -13],
      ],
      7,
    )
  } else if (kind === 'ren') {
    p.shell(0x502897, [
      [28, 3, 3, 15],
      [40, 15, 9, 12],
      [50, 21, 9, 9],
      [56, 17, 6, 8],
    ])
    for (const s of [-1, 1]) {
      f(ivory, [s * 7, 50, -12], [s * 8, 50, -12], [s * 6, 30, -14.6], [s * 5, 31, -14.6])
    }
    f(accent, [0, 42, -15], [-4, 37, -15], [0, 30, -14], [4, 37, -15])
  } else {
    const suit = kind === 'vale'
    f(ink, [-11, 51, -12], [11, 51, -12], [1, suit ? 24 : 10, -15.8], [-2, suit ? 24 : 10, -15.8])
    f(accent, [0, 47, -14], [-4, 49, -13], [4, 49, -13])
    f(accent, [0, 48, -14], [2, 36, -15.2], [0, 30, -15.5], [-2, 36, -15.2])
    for (const s of [-1, 1]) {
      f(
        suit ? 0xc9c8d8 : 0xff7373,
        [s * 9, 55, -9],
        [s * 17, 47, -9],
        [s * 12, 44, -12],
        [s * 2, 30, -15.4],
      )
    }
    if (!suit) {
      p.shell(ink, [
        [10, 18, 13.7],
        [22, 16, 12.5],
      ])
      f(ivory, [-2, 44, 14.5], [3, 44, 14.5], [-5, 31, 14.5], [-10, 31, 14.5])
      f(ivory, [6, 44, 14.5], [11, 44, 14.5], [3, 31, 14.5], [-2, 31, 14.5])
    }
  }
}
function upperArm(p: Part, o: Palette) {
  const hero = o.kind === 'volt'
  p.shell(
    o.jacket,
    [
      [-31, 6, 6],
      [-19, 8, 8],
      [-8, 9, 9],
      [4, 8, 8],
      [8, 5, 6],
    ],
    8,
  )
  if (hero) {
    p.shell(
      cobalt,
      [
        [-10, 9.4, 9.4],
        [1, 11, 11],
        [7, 7, 7],
        [9, 3, 3],
      ],
      8,
    )
    p.shell(
      gold,
      [
        [-10, 9.8, 9.8],
        [-6, 10.6, 10.6],
      ],
      8,
    )
    p.shell(
      cyan,
      [
        [-15, 9, 9],
        [-13, 9, 9],
      ],
      8,
    )
  }
  if (o.kind === 'mira')
    p.shell(
      ivory,
      [
        [-11, 10, 10],
        [-7, 10, 10],
      ],
      8,
    )
}
function lowerArm(p: Part, o: Palette, y = 0) {
  const hero = o.kind === 'volt',
    gloves = hero || o.kind === 'mira'
  p.shell(
    gloves ? ink : o.skin,
    [
      [y - 35, 4, 4],
      [y - 30, 5, 6],
      [y - 24, 5.7, 5.2],
      [y - 19, 4.5, 4.5],
    ],
    8,
  )
  p.shell(
    gloves ? ink : o.jacket,
    [
      [y - 22, 4.9, 4.9],
      [y - 19, 5, 5],
      [y - 10, 7.4, 7.4],
      [y - 2, 7.8, 7.8],
      [y + 3, 6.5, 6.5],
    ],
    8,
  )
  if (hero) {
    p.shell(
      cobalt,
      [
        [-21, 6, 6],
        [-11, 8, 8],
        [1, 8.5, 8.5],
      ],
      8,
    )
    p.shell(
      gold,
      [
        [-19, 7, 7],
        [-16, 8.2, 8.2],
      ],
      8,
    )
    p.shell(
      gold,
      [
        [-4, 9, 9],
        [1, 9, 9],
      ],
      8,
    )
    p.shell(
      cyan,
      [
        [-11, 8.4, 8.4],
        [-9, 8.6, 8.6],
      ],
      8,
    )
    p.shell(
      navy,
      [
        [-33, 5.5, 5.5],
        [-27, 6, 6.7],
        [-21, 5, 5.4],
      ],
      8,
    )
    for (let i = 0; i < 4; i++) {
      const y = -33 + i * 2.1
      p.shell(
        cobalt,
        [
          [y, 5, 1.4, -5],
          [y + 1.65, 5, 1.5, -5],
        ],
        6,
      )
    }
  }
}
function thigh(p: Part, o: Palette) {
  p.shell(
    o.pants,
    [
      [-43, 6, 6],
      [-26, 9, 9],
      [-5, 10.1, 11],
      [6, 9, 9],
    ],
    8,
  )
  if (o.kind === 'volt') {
    p.shell(
      cobalt,
      [
        [-32, 8, 8],
        [-18, 10, 10],
        [-10, 10.2, 11],
      ],
      8,
    )
    p.shell(
      gold,
      [
        [-21, 10.3, 10.3],
        [-18, 10.5, 10.6],
      ],
      8,
    )
    p.shell(
      ink,
      [
        [-45, 6.8, 7],
        [-41, 8, 9],
        [-36, 7, 8],
      ],
      8,
    )
  }
}
function shin(p: Part, o: Palette, y = 0) {
  p.shell(
    o.pants,
    [
      [y - 42, 5, 5],
      [y - 29, 6, 6],
      [y - 16, 8, 8, 1],
      [y - 6, 7, 7],
      [y + 3, 6, 6],
    ],
    8,
  )
  if (o.kind === 'volt') {
    p.shell(
      cobalt,
      [
        [-39, 6, 6],
        [-16, 8.3, 8.3],
        [-12, 8, 8],
      ],
      8,
    )
    p.shell(
      gold,
      [
        [-17, 8.6, 8.6],
        [-12, 8.6, 8.6],
      ],
      8,
    )
    p.shell(
      cyan,
      [
        [-35, 7, 7],
        [-33, 7.4, 7.4],
      ],
      8,
    )
  }
}
function shoe(p: Part, o: Palette, y = 0) {
  p.shell(
    ink,
    [
      [y - 10, 6, 13, -5],
      [y - 5, 6, 14, -5],
      [y + 2, 6, 9, -1],
      [y + 6, 5, 6],
    ],
    8,
  )
  p.shell(
    o.kind === 'vale' ? 0x5c3444 : o.accent,
    [
      [y - 10, 6.4, 13.6, -5],
      [y - 8, 6.5, 14, -5],
    ],
    8,
  )
}

// One dynamic mesh for the two scarf tails. Each strip has a highlighted edge
// and a folded dark underside and bends continuously from collar to tip.
function scarf() {
  const indices: number[] = []
  const colors: number[] = []
  for (let tail = 0; tail < 2; tail++) {
    for (let i = 0; i <= 14; i++) {
      for (const col of [ember, gold, gold, 0xfff7a2]) {
        const tint = new THREE.Color(tail ? shade(col, 0.75) : col)
        colors.push(tint.r, tint.g, tint.b)
      }
      if (!i) continue
      for (let k = 0; k < 3; k++) {
        const a = (tail * 15 + i - 1) * 4 + k
        indices.push(a, a + 1, a + 4, a + 1, a + 4, a + 5)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  const pos = new THREE.BufferAttribute(new Float32Array(colors.length), 3)
  geometry.setAttribute('position', pos.setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(-15, 25, 30), 140)
  return { mesh: new THREE.Mesh(geometry, outfit), pos }
}
type Limb = {
  arm: THREE.Mesh
  leg: THREE.Mesh
  elbow?: THREE.Mesh
  knee?: THREE.Mesh
  foot?: THREE.Mesh
}
type Rig = {
  hips: THREE.Group
  body: THREE.Mesh
  face?: THREE.Mesh
  cape?: THREE.BufferAttribute
  limbs: Limb[]
  phase: number
  offset: number
  last?: number
}
const rigs = new WeakMap<THREE.Group, Rig>()
const models = new Map<string, THREE.Mesh>()
function shaped(o: Palette, name: string, build: (p: Part, o: Palette) => void) {
  const key = o.kind + o.jacket + '-' + o.skin + '-' + o.pants + '-' + o.hair + name
  let part = models.get(key)
  if (!part) {
    const p = new Part()
    build(p, o)
    part = p.mesh()
    models.set(key, part)
  }
  return part.clone()
}
export function makePerson(kind: PersonKind, seed = 0): THREE.Group {
  const o = palette(kind, Math.abs(Math.floor(seed)))
  const local = kind === 'local'
  const person = new THREE.Group()
  const model = new THREE.Group()
  person.add(model)
  const scale = local ? 0.0095 + Math.abs(Math.sin(seed)) * 0.001 : kind === 'mira' ? 0.00995 : 0.01065
  model.scale.set(scale * (kind === 'mira' ? 0.815 : 0.855), scale, scale)
  const spot = new THREE.Mesh(patch, shadow)
  spot.position.set(-6, 0.9, 5)
  spot.scale.set(37, 1, 32)
  model.add(spot)
  const hips = new THREE.Group()
  model.add(hips)
  const body = shaped(o, 'body', torso)
  hips.add(body)
  const rig: Rig = { hips, body, limbs: [], phase: seed * 2, offset: seed * 3.7 }
  if (!local) {
    const face = shaped(o, 'head', head)
    face.position.set(0, 59, -2)
    face.scale.set(0.82, 0.77, 0.81)
    body.add(face)
    rig.face = face
  }
  if (kind === 'volt') {
    const { mesh, pos } = scarf()
    body.add(mesh)
    rig.cape = pos
  }
  for (const side of [-1, 1]) {
    const arm = shaped(o, 'arm', (p, o) => {
      upperArm(p, o)
      if (local) lowerArm(p, o, -27)
    })
    arm.position.set(side * (kind === 'mira' ? 21 : 23), 44, 0)
    arm.scale.set(0.87, 1, 0.9)
    body.add(arm)
    const leg = shaped(o, 'leg', (p, o) => {
      thigh(p, o)
      if (local) {
        shin(p, o, -41)
        shoe(p, o, -82)
      }
    })
    leg.position.set(side * 9.2, 0, 0)
    hips.add(leg)
    const limb: Limb = { arm, leg }
    if (!local) {
      const elbow = shaped(o, 'elbow', lowerArm)
      elbow.position.set(0, -27, 0)
      arm.add(elbow)
      const knee = shaped(o, 'knee', shin)
      knee.position.set(0, -41, 0)
      leg.add(knee)
      const foot = shaped(o, 'foot', shoe)
      foot.position.set(0, -41, 0)
      knee.add(foot)
      Object.assign(limb, { elbow, knee, foot })
    }
    rig.limbs.push(limb)
  }
  rigs.set(person, rig)
  animatePerson(person, 0, 0)
  return person
}

export function animatePerson(person: THREE.Group, time: number, speed: number): void {
  const rig = rigs.get(person)
  if (!rig) return
  const { hips, body, face, limbs, cape } = rig
  const dt = Math.min(0.1, Math.max(0, time - (rig.last ?? time)))
  rig.last = time
  const motion = Math.min(1, Math.abs(speed) / 1.25)
  const run = THREE.MathUtils.smoothstep(Math.abs(speed), 1.5, 5)
  rig.phase =
    (rig.phase + dt * TAU * (0.55 + 0.16 * Math.min(8, Math.abs(speed)) + 0.42 * motion) * motion) % TAU
  const t = time + rig.offset
  const stride = Math.cos(rig.phase) * motion
  const lift = Math.sin(rig.phase)
  const idle = Math.sin(t * 2.4) * (1 - motion)
  hips.position.y = 91.7 - motion * (3 + 3 * run) + lift * lift * motion * (3 + 6 * run)
  hips.rotation.y = -stride * (0.06 + 0.14 * run)
  body.rotation.y = stride * (0.17 + 0.26 * run)
  body.rotation.x = -0.025 - 0.24 * run + 0.016 * idle
  body.scale.y = 1 + idle * 0.009
  if (face) {
    face.rotation.x = -body.rotation.x * 0.7
    face.rotation.y = Math.sin(t * 0.95) * 0.11 * (1 - motion) - body.rotation.y * 0.54
  }
  for (let i = 0; i < 2; i++) {
    const { arm, leg, elbow, knee, foot } = limbs[i]
    const sign = i === 0 ? -1 : 1
    const swing = stride * sign
    const backswing = Math.max(0, -lift * sign) * motion
    arm.rotation.x = -swing * (0.36 + 0.59 * run) - 0.18 - 0.37 * run - 0.035 * idle
    arm.rotation.z = sign * (0.13 + 0.016 * idle + 0.11 * run)
    leg.rotation.z = sign * 0.047 * (1 - motion)
    leg.rotation.x = swing * (0.33 + 0.22 * run)
    if (knee && foot && elbow) {
      elbow.rotation.x = 0.35 + 0.89 * run + 0.07 * motion
      elbow.rotation.z = -sign * (0.11 + 0.14 * run)
      // Solve a two-segment leg from hip to ankle. During stance the sole
      // stays flat; the foot rolls off the ground on the return swing.
      const height = hips.position.y - 10 - backswing * (13 + 26 * run)
      const reach = swing * (26 + 19 * run)
      const bend = Math.acos(Math.min(1, Math.hypot(reach, height) / 82))
      leg.rotation.x = Math.atan2(reach, height) + bend
      knee.rotation.x = -2 * bend
      foot.rotation.x = bend * 2 - leg.rotation.x - backswing * (0.36 + 0.66 * run)
    }
  }
  if (cape) {
    for (let tail = 0; tail < 2; tail++) {
      const length = tail ? 52 : 86
      for (let i = 0; i <= 14; i++) {
        const s = i / 14,
          a = t * (4 + 5 * run) - s * 7 + tail
        const x = -13 - s * (tail ? 4 : 22) + s * (7 + run * 12) * Math.cos(a * 0.72)
        const y = 52 - s * length * (0.92 - 0.76 * run) + s * 7 * Math.sin(a)
        const z =
          17 +
          Math.sin(Math.min(1, s * 4) * 1.57) * 8 +
          s * length * (0.18 + 0.81 * run) +
          5 * s * Math.cos(a)
        const w = (tail ? 5 : 8) * (1 - 0.24 * s)
        for (let j = 0; j < 4; j++) {
          const across = (j / 1.5 - 1) * w
          const fold = j === 0 || j === 3 ? 0 : 2
          const cut = i === 14 ? across * 0.67 : 0
          const tilt = across * Math.sin(a * 0.56) * 0.65 + fold
          cape.setXYZ(
            (tail * 15 + i) * 4 + j,
            x + across,
            y + tilt * run + cut * (1 - run),
            z + tilt * (1 - run) + cut * run,
          )
        }
      }
    }
    cape.needsUpdate = true
  }
}
