import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
} from 'three'

export type CarKind = 'hero' | 'patrol' | 'traffic' | 'courier'
type Point = [number, number, number]
type Row = [z: number, width: number, y: number]

const ink = 0x0c0d20
const trim = 0x252945
const steel = 0x7885aa
const glass = 0x182546
const cyan = 0x2cfaff
const sides = [-1, 1]
const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })
// Reflect the sunset and passing street lights in the bodywork, without a second camera.
const clearcoat = material.clone()
clearcoat.onBeforeCompile = (shader) => {
  const varyings = 'varying vec3 carRay; varying vec3 carPosition; varying float carEdge;\n'
  shader.vertexShader =
    varyings +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `
    #include <project_vertex>
    vec3 world = (modelMatrix * vec4(position, 1.)).xyz;
    vec3 normalWorld = normalize(mat3(modelMatrix) * normal);
    vec3 sight = normalize(world - cameraPosition);
    carRay = reflect(sight,normalWorld);
    carPosition = world;
    carEdge = 1. - abs(dot(sight,normalWorld));
  `,
    )
  shader.fragmentShader =
    varyings +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec3 ray = normalize(carRay);
    float sky = smoothstep(-.25,.83,ray.y);
    float edge = carEdge*carEdge;
    vec3 projected = carPosition + ray * 10.;
    float passing = smoothstep(.93,1.,abs(sin(dot(projected.xz,vec2(.9,.62)))));
    float light = pow(max(dot(ray,normalize(vec3(-.5,.43,-.45))),0.),30.);
    vec3 reflection = mix(vec3(.79,.32,.23),vec3(.27,.41,.94),sky);
    float horizon = smoothstep(-.24,.01,ray.y) * (1.-smoothstep(.03,.25,ray.y));
    outgoingLight *= .70 + .34 * sky;
    outgoingLight += reflection * (.014 + edge*.25 + horizon*.07 + passing*.083*sky);
    outgoingLight += vec3(1.,.79,.4) * light * .78;
    #include <opaque_fragment>
  `,
    )
}
const shade = (color: number, brightness: number) => new Color(color).multiplyScalar(brightness).getHex()

// Baked panel colors let each static vehicle use one opaque draw, including its tires.
class Panels {
  vertices: number[] = []
  colors: number[] = []
  face(tint: number, ...points: Point[]) {
    const c = new Color(tint)
    for (let i = 1; i < points.length - 1; i++) {
      this.vertices.push(...points[0], ...points[i], ...points[i + 1])
      for (let j = 0; j < 3; j++) this.colors.push(c.r, c.g, c.b)
    }
  }
  box(tint: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const p = (a: number, b: number, c: number): Point => [
      x + (a * w) / 2,
      y + (b * h) / 2,
      z + (c * d) / 2,
    ]
    for (const s of sides) {
      this.face(shade(tint, 0.68), p(s, -1, -1), p(s, 1, -1), p(s, 1, 1), p(s, -1, 1))
      this.face(tint, p(-1, -1, s), p(-1, 1, s), p(1, 1, s), p(1, -1, s))
      this.face(s === 1 ? shade(tint, 1.35) : ink, p(-1, s, -1), p(-1, s, 1), p(1, s, 1), p(1, s, -1))
    }
  }
  mesh(gloss = false) {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.vertices, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    if (gloss) geo.computeVertexNormals()
    return new Mesh(geo, gloss ? clearcoat : material)
  }
}

function wheel(b: Panels, s: number, z: number, hero: boolean) {
  const n = hero ? 20 : 10
  const rim = (r: number, i: number, offset = 0): Point => {
    const a = (Math.PI * 2 * i) / n
    return [s * (1.119 + offset), 0.376 + Math.cos(a) * r, z + Math.sin(a) * r]
  }
  for (let i = 0; i < n; i++) {
    const j = i + 1
    b.face(
      i < n / 4 ? 0x28293e : 0x121326,
      rim(0.37, i),
      rim(0.37, j),
      rim(0.37, j, -0.285),
      rim(0.37, i, -0.285),
    )
    b.face(ink, rim(0, 0), rim(0.37, i), rim(0.37, j))
    b.face(
      hero ? cyan : steel,
      rim(0.255, i, 0.004),
      rim(0.255, j, 0.004),
      rim(0.23, j, 0.004),
      rim(0.23, i, 0.004),
    )
    if (i % (hero ? 4 : 2) === 0) {
      b.face(
        hero ? 0xcad1ec : steel,
        rim(0.23, i, 0.006),
        rim(0.23, i + 1, 0.006),
        rim(0.043, i + 2, 0.006),
        rim(0.043, i, 0.006),
      )
    }
    if (hero) b.face(0xffba00, rim(0, 0, 0.01), rim(0.055, i, 0.01), rim(0.055, j, 0.01))
  }
}

function chassis(b: Panels, paint: number, kind: CarKind) {
  const hero = kind === 'hero'
  const van = kind === 'courier'
  const mid = shade(paint, 0.72),
    dark = shade(paint, 0.38)
  const bright = new Color(paint).lerp(new Color(0xffffff), 0.45).getHex()
  const rows: Row[] = [
    [-2.32, 0.953, hero ? 0.67 : 0.806],
    [-1.65, 1.08, 0.87],
    [-0.86, 1.05, 0.9],
    [1, 1.05, 0.9],
    [1.58, 1.094, 0.94],
    [2.32, 1.025, 0.898],
  ]
  for (const s of sides) {
    const section = ([z, w, y]: Row): Point[] => [
      [0, 0.119, z],
      [s * (w - 0.045), 0.119, z],
      [s * (w + 0.012), 0.213, z],
      [s * (w - 0.03), 0.26, z],
      [s * w, y - 0.175, z],
      [s * w, y - 0.1, z],
      [s * (w - 0.115), y, z],
      [0, y, z],
    ]
    const palette = [ink, trim, ink, mid, dark, paint, paint]
    for (let i = 1; i < rows.length; i++) {
      const u = section(rows[i - 1]),
        v = section(rows[i])
      palette.forEach((tint, j) => b.face(tint, u[j], u[j + 1], v[j + 1], v[j]))
      if (hero) {
        for (const [l, r] of [
          [0.048, 0.318],
          [0.36, 0.39],
        ]) {
          const strip = (row: Row, x: number): Point => [s * x, row[2] + 0.004, row[0]]
          b.face(ink, strip(rows[i - 1], l), strip(rows[i - 1], r), strip(rows[i], r), strip(rows[i], l))
        }
      }
    }
    for (const row of [rows[0], rows[rows.length - 1]]) {
      const pts = section(row)
      for (let i = 1; i < pts.length - 1; i++)
        b.face(i === 1 ? trim : i === 2 ? ink : mid, [0, pts[i][1], row[0]], pts[i], pts[i + 1], [
          0,
          pts[i + 1][1],
          row[0],
        ])
    }
    for (const z of [-1.47, 1.47]) {
      const arc = (i: number, r: number, x: number): Point => [
        s * x,
        0.325 + Math.sin((i * Math.PI) / 8) * r,
        z + Math.cos((i * Math.PI) / 8) * r,
      ]
      for (let i = 0; i < 8; i++) {
        b.face(ink, arc(i, 0.441, 1.107), arc(i + 1, 0.441, 1.107), arc(i + 1, 0.0, 1.107))
        b.face(
          mid,
          arc(i, 0.466, 1.106),
          arc(i + 1, 0.466, 1.106),
          arc(i + 1, 0.507, 1.033),
          arc(i, 0.507, 1.033),
        )
      }
      if (!hero) wheel(b, s, z, false)
    }
    // The doors sit slightly inside the flared wheel arches.
    b.box(ink, s * 1.046, 0.243, 0, 0.105, 0.107, 2.07)
    if (hero) {
      b.box(cyan, s * 1.103, 0.248, 0, 0.013, 0.026, 1.93)
      b.face(
        ink,
        [s * 1.06, 0.29, -0.94],
        [s * 1.06, 0.5, 0.1],
        [s * 1.06, 0.68, 1],
        [s * 1.06, 0.29, 1],
      )
      b.face(cyan, [s * 1.065, 0.39, -0.57], [s * 1.065, 0.55, 0.49], [s * 1.065, 0.48, 0.35])
      b.box(ink, s * 1.05, 0.643, 0.45, 0.022, 0.045, 0.249)
    } else if (kind === 'patrol') {
      b.face(
        0xe5dbf3,
        [s * 1.06, 0.31, -0.91],
        [s * 1.06, 0.728, -0.91],
        [s * 1.06, 0.728, 0.86],
        [s * 1.06, 0.31, 0.58],
      )
      b.face(
        0x2261c9,
        [s * 1.067, 0.34, -0.61],
        [s * 1.067, 0.7, -0.34],
        [s * 1.067, 0.7, 0.19],
        [s * 1.067, 0.34, -0.05],
      )
    }
    b.box(ink, s * 1.055, 1, -0.67, 0.24, 0.109, 0.17)
    b.box(paint, s * 1.095, 1.06, -0.67, 0.19, 0.064, 0.172)
    b.box(steel, s * 1.106, 1.013, -0.58, 0.128, 0.065, 0.008)
    // Split running lights with a black frame.
    const y = rows[0][2]
    b.face(
      ink,
      [s * 0.35, y - 0.081, -2.33],
      [s * 0.948, y - 0.03, -2.33],
      [s * 0.913, y - 0.225, -2.33],
      [s * 0.52, y - 0.205, -2.33],
    )
    b.face(
      0xeaffff,
      [s * 0.396, y - 0.093, -2.34],
      [s * 0.913, y - 0.05, -2.34],
      [s * 0.884, y - 0.137, -2.34],
      [s * 0.527, y - 0.16, -2.34],
    )
    b.box(ink, s * 0.713, 0.3, -2.338, 0.37, 0.115, 0.042)
    if (hero) {
      b.box(cyan, s * 0.725, 0.28, -2.361, 0.33, 0.029, 0.01)
      for (let i = 0; i < 3; i++)
        b.box(ink, s * 0.661, 0.89 + i * 0.005, -1.49 + i * 0.13, 0.26, 0.016, 0.061)
    }
    // Wraparound taillight housing with three angled LED blades.
    b.face(
      ink,
      [s * 0.167, 0.83, 2.332],
      [s * 0.996, 0.81, 2.332],
      [s * 0.978, 0.564, 2.332],
      [s * 0.314, 0.564, 2.332],
    )
    for (let i = 0; i < 3; i++) {
      const x = 0.35 + i * 0.193
      b.face(
        0xff143e,
        [s * (x - 0.053), 0.765, 2.338],
        [s * (x + 0.13), 0.765, 2.338],
        [s * (x + 0.191), 0.608, 2.338],
        [s * (x + 0.021), 0.608, 2.338],
      )
      b.face(
        0xff999e,
        [s * (x - 0.046), 0.753, 2.344],
        [s * (x + 0.127), 0.753, 2.344],
        [s * (x + 0.136), 0.727, 2.344],
        [s * (x - 0.03), 0.727, 2.344],
      )
    }
    b.box(ink, s * 0.71, 0.359, 2.325, 0.47, 0.274, 0.039)
    b.box(steel, s * 0.687, 0.339, 2.35, 0.316, 0.137, 0.06)
    b.box(ink, s * 0.687, 0.339, 2.39, 0.251, 0.092, 0.03)
    if (hero) b.box(cyan, s * 0.687, 0.339, 2.41, 0.222, 0.046, 0.01)
  }
  b.box(ink, 0, 0.328, -2.333, 0.993, 0.271, 0.04)
  b.box(van ? steel : trim, 0, 0.175, -2.343, 1.996, 0.078, 0.118)
  b.box(ink, 0, 0.162, 2.321, 2.065, 0.098, 0.1)
  b.box(ink, 0, 0.47, 2.338, 0.567, 0.236, 0.04)
  b.box(hero ? 0xffdf49 : 0xc1cdec, 0, 0.47, 2.361, 0.488, 0.176, 0.02)
  if (!hero) return
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const x = s * (0.113 + 0.075 * i)
      b.face(
        trim,
        [x, 0.424, -2.355],
        [x + 0.019, 0.424, -2.355],
        [x + 0.019 - s * 0.05, 0.229, -2.355],
        [x - s * 0.05, 0.229, -2.355],
      )
    }
  }
  b.face(
    cyan,
    [-0.015, 0.443, -2.358],
    [0.061, 0.443, -2.358],
    [-0.047, 0.303, -2.358],
    [-0.092, 0.303, -2.358],
  )
  b.face(
    cyan,
    [-0.058, 0.341, -2.359],
    [0.073, 0.341, -2.359],
    [-0.048, 0.213, -2.359],
    [-0.013, 0.303, -2.359],
  )
  // Stroked VOLT plate, legible without a separate font texture.
  const lines = [
    [-0.208, 0.524, -0.17, 0.417],
    [-0.17, 0.417, -0.13, 0.524],
    [-0.094, 0.415, -0.094, 0.525],
    [-0.024, 0.415, -0.024, 0.525],
    [-0.094, 0.415, -0.024, 0.415],
    [-0.094, 0.525, -0.024, 0.525],
    [0.02, 0.525, 0.02, 0.415],
    [0.02, 0.415, 0.093, 0.415],
    [0.118, 0.525, 0.206, 0.525],
    [0.162, 0.525, 0.162, 0.415],
  ]
  for (const [x, y, u, v] of lines) {
    const a = Math.atan2(v - y, u - x),
      dx = 0.012 * Math.cos(a),
      dy = 0.012 * Math.sin(a)
    b.face(
      ink,
      [x - dy, y + dx, 2.375],
      [x + dy, y - dx, 2.375],
      [u + dy, v - dx, 2.375],
      [u - dy, v + dx, 2.375],
    )
  }
  for (let x = -0.4; x < 0.42; x += 0.2) b.box(trim, x, 0.16, 2.36, 0.04, 0.135, 0.137)
  b.box(cyan, 0, 0.204, 2.381, 1.952, 0.024, 0.02)
  b.face(bright, [-0.142, 0.796, 2.338], [0.142, 0.796, 2.338], [0, 0.648, 2.338])
}

function roof(b: Panels, paint: number, kind: CarKind) {
  const hero = kind === 'hero'
  const y = hero ? 1.409 : 1.57
  const back = hero ? 0.655 : 0.856
  const end = hero ? 1.615 : 1.446
  const angle = (s: number, z: number): Point => [s * 0.695, y, z]
  b.face(paint, angle(-1, -0.298), angle(1, -0.298), angle(1, back), angle(-1, back))
  b.face(glass, [-0.924, 0.898, -1.14], [0.924, 0.898, -1.14], angle(1, -0.298), angle(-1, -0.298))
  const reflectionY = 0.898 + (y - 0.898) * 0.29 + 0.012
  b.face(
    0x415782,
    [-0.71, reflectionY, -0.896],
    [-0.386, reflectionY, -0.896],
    [0.593, y + 0.011, -0.296],
    [0.25, y + 0.011, -0.296],
  )
  b.face(ink, [-0.847, 0.942, end], [0.847, 0.942, end], angle(1, back), angle(-1, back))
  const pane = (x: number, t: number, depth = 0): Point => [
    x,
    0.954 + (y - 0.942) * t + depth,
    end + (back - end) * t + 0.012,
  ]
  b.face(0x273358, pane(-0.724, 0.11), pane(0.724, 0.11), pane(0.61, 0.966), pane(-0.61, 0.966))
  b.face(
    0x414c79,
    pane(-0.714, 0.16, 0.005),
    pane(-0.515, 0.16, 0.005),
    pane(0.318, 0.954, 0.005),
    pane(0.021, 0.954, 0.005),
  )
  if (hero)
    for (const t of [0.139, 0.279, 0.419]) {
      b.face(
        ink,
        pane(-0.76, t, 0.012),
        pane(0.76, t, 0.012),
        pane(0.76, t + 0.06, 0.012),
        pane(-0.76, t + 0.06, 0.012),
      )
    }
  for (const s of sides) {
    const a: Point = [s * 0.928, 0.88, -1.136],
      d: Point = [s * 0.919, 0.899, end]
    const p = angle(s, -0.298),
      q = angle(s, back)
    b.face(glass, a, p, q, d)
    b.face(ink, a, p, [s * 0.696, y, -0.174], [s * 0.937, 0.885, -0.979])
    b.face(paint, p, a, [s * 0.864, 0.899, -1.153], [s * 0.634, y, -0.309])
    b.face(shade(paint, 0.8), [s * 0.694, y, back - 0.126], q, d, [s * 0.941, 0.89, end - 0.61])
    b.face(
      paint,
      [s * 0.694, y, back - 0.008],
      [s * 0.632, y, back + 0.002],
      [s * 0.772, 0.943, end + 0.014],
      d,
    )
    b.face(
      ink,
      [s * 0.712, y, 0.095],
      [s * 0.712, y, 0.175],
      [s * 0.934, 0.899, 0.275],
      [s * 0.934, 0.899, 0.195],
    )
    if (hero) {
      for (const [l, r] of [
        [0.048, 0.318],
        [0.36, 0.39],
      ])
        b.face(
          ink,
          [s * l, y + 0.003, -0.298],
          [s * r, y + 0.003, -0.298],
          [s * r, y + 0.003, back],
          [s * l, y + 0.003, back],
        )
      // Swan-neck supports, endplates and two-plane rear wing.
      b.face(
        ink,
        [s * 0.663, 0.89, 1.737],
        [s * 0.663, 1.256, 2.068],
        [s * 0.663, 1.256, 2.254],
        [s * 0.663, 0.89, 2.053],
      )
      b.box(trim, s * 0.664, 1.081, 2.028, 0.068, 0.365, 0.065)
      b.box(ink, s * 1.108, 1.263, 2.142, 0.045, 0.232, 0.51)
      b.box(paint, s * 1.108, 1.378, 2.142, 0.049, 0.041, 0.51)
    }
  }
  if (hero) {
    b.box(ink, 0, 1.274, 2.133, 2.22, 0.079, 0.377)
    b.box(cyan, 0, 1.318, 2.289, 2.184, 0.013, 0.036)
    b.box(paint, 0, 1.278, 2.329, 2.225, 0.026, 0.016)
  }
  if (kind === 'patrol') b.box(ink, 0, 1.61, 0.073, 1.489, 0.101, 0.325)
}

function courier(b: Panels, paint: number) {
  b.box(paint, 0, 1.429, 0.949, 1.975, 1.275, 2.74)
  b.box(paint, 0, 1.305, -0.615, 1.947, 0.92, 0.752)
  b.box(paint, 0, 1.794, -0.575, 1.947, 0.101, 0.751)
  b.face(
    glass,
    [-0.937, 0.902, -1.473],
    [0.937, 0.902, -1.473],
    [0.912, 1.789, -0.993],
    [-0.912, 1.789, -0.993],
  )
  for (const s of sides) {
    b.face(
      glass,
      [s * 0.981, 0.905, -1.472],
      [s * 0.981, 1.797, -0.994],
      [s * 0.981, 1.797, -0.474],
      [s * 0.981, 0.905, -0.474],
    )
    b.box(ink, s * 0.991, 1.299, 0.94, 0.017, 0.368, 2.744)
    b.box(ink, s * 0.477, 1.45, 2.329, 0.927, 1.122, 0.023)
    b.box(shade(paint, 0.69), s * 0.477, 1.45, 2.351, 0.876, 1.073, 0.024)
    b.box(steel, s * 0.872, 1.969, 2.373, 0.176, 0.064, 0.033)
    b.box(ink, s * 0.101, 1.274, 2.373, 0.066, 0.254, 0.025)
    for (let i = 0; i < 3; i++) {
      const j = i * 0.228
      b.face(
        0xffdb72,
        [s * (0.117 + j), 1.815, 2.366],
        [s * (0.243 + j), 1.815, 2.366],
        [s * (0.38 + j), 1.494, 2.366],
        [s * (0.255 + j), 1.494, 2.366],
      )
      b.face(
        0xffdb72,
        [s * 1.015, 1.467, 0.551 + j],
        [s * 1.015, 1.467, 0.677 + j],
        [s * 1.015, 1.133, 0.806 + j],
        [s * 1.015, 1.133, 0.68 + j],
      )
    }
  }
}

function makeShadow() {
  const geo = new BufferGeometry()
  const points: number[] = [],
    colors: number[] = []
  for (let i = 0; i <= 24; i++) {
    const a = (i * Math.PI) / 12
    const curve = (n: number) => Math.sign(n) * Math.sqrt(Math.abs(n))
    const x = curve(Math.cos(a)),
      z = curve(Math.sin(a))
    for (const r of [0.82, 1]) {
      points.push(1.47 * x * r, 0.035, 2.86 * z * r)
      colors.push(0.004, 0.006, 0.019, r === 1 ? 0 : 0.68)
    }
  }
  const idx: number[] = []
  for (let i = 0; i < 48; i += 2) idx.push(0, i, i + 2, i, i + 1, i + 2, i + 1, i + 2, i + 3)
  geo.setAttribute('position', new Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 4))
  geo.setIndex(idx)
  return new Mesh(
    geo,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  )
}
const shadow = makeShadow()

// Soft lights, reflected on the pavement and on the air directly behind the lamps.
function glow(when: 'running' | 'braking' | 'boost') {
  const p: number[] = [],
    c: number[] = []
  function pool(
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    power: number,
    ground = false,
  ) {
    const col = new Color(tint)
    const insert = (dx: number, dy: number, strength: number) => {
      p.push(x + w * dx, y + (ground ? 0 : h * dy), z + (ground ? h * dy : 0))
      c.push(col.r, col.g, col.b, power * strength)
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        b = a + Math.PI / 8
      insert(0, 0, 1)
      insert(Math.cos(a), Math.sin(a), 0)
      insert(Math.cos(b), Math.sin(b), 0)
    }
  }
  for (const s of sides) {
    if (when === 'running') {
      pool(0xfff0ce, s * 0.672, 0.57, -2.364, 0.48, 0.2, 0.52)
      pool(0xff193b, s * 0.635, 0.707, 2.38, 0.57, 0.19, 0.34)
      pool(cyan, s * 0.687, 0.339, 2.431, 0.315, 0.146, 0.5)
      pool(0x158efe, s * 0.691, 0.044, 2.26, 0.895, 1.02, 0.32, true)
      pool(0xffeebb, s * 0.652, 0.049, -3.08, 1.0, 2.5, 0.22, true)
    } else if (when === 'braking') {
      pool(0xff1338, s * 0.635, 0.689, 2.403, 0.692, 0.336, 0.69)
      pool(0xff0620, s * 0.635, 0.047, 2.81, 0.69, 1.32, 0.55, true)
    } else {
      pool(0x00eaff, s * 0.686, 0.343, 2.71, 0.598, 0.386, 0.66)
      pool(0x04beff, s * 0.686, 0.047, 3.06, 0.903, 1.71, 0.7, true)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(p, 3))
  geo.setAttribute('color', new Float32BufferAttribute(c, 4))
  return new Mesh(
    geo,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  )
}
const runningLights = glow('running')

function makeThruster() {
  const b = new Panels()
  for (const s of sides) {
    const x = s * 0.687
    for (const [h, w, length, tint] of [
      [0.087, 0.161, 1.13, 0x1387ff],
      [0.053, 0.118, 0.743, cyan],
      [0.042, 0.074, 0.49, 0xefffff],
    ]) {
      for (const axis of sides) {
        b.face(tint, [x - w, 0.339 + axis * h, 0], [x + w, 0.339 + axis * h, 0], [x, 0.339, length])
        b.face(tint, [x + axis * w, 0.339 - h, 0], [x + axis * w, 0.339 + h, 0], [x, 0.339, length])
      }
    }
  }
  const mesh = b.mesh()
  mesh.material = new MeshBasicMaterial({
    vertexColors: true,
    side: DoubleSide,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    opacity: 0.53,
    forceSinglePass: true,
  })
  const pool = glow('boost')
  pool.position.z = -2.414
  mesh.add(pool)
  mesh.position.z = 2.414
  mesh.visible = false
  return mesh
}

const thruster = makeThruster()
const wheelMesh = (() => {
  const b = new Panels()
  wheel(b, 1, 0, true)
  const mesh = b.mesh()
  mesh.geometry.translate(-0.98, -0.376, 0)
  return mesh
})()
const brakes = (() => {
  const b = new Panels()
  b.box(0xff0434, 0, 1.244, 2.332, 1.186, 0.041, 0.025)
  for (const s of sides) b.box(0xff6849, s * 0.627, 0.674, 2.354, 0.626, 0.049, 0.019)
  const brake = b.mesh()
  brake.add(glow('braking'))
  return brake
})()
const siren = (() => {
  const b = new Panels()
  b.box(0x1369ff, -0.377, 1.716, 0.074, 0.674, 0.124, 0.274)
  b.box(0xff1d3e, 0.377, 1.716, 0.074, 0.674, 0.124, 0.274)
  b.box(0xffffff, 0.377, 1.719, 0.077, 0.37, 0.136, 0.285)
  return b.mesh()
})()
const bodies = new Map<string, Mesh>()
const defaults = { hero: 0xffcd0e, traffic: 0x629be9, patrol: 0x242947, courier: 0xf22b37 }
type Motion = { last?: number; wheels?: Group[]; turbo?: Mesh; stop?: Mesh; lights?: Mesh }
const controls = new WeakMap<Group, Motion>()

/** Models face -Z with the tires resting on y = 0. Geometry is shared between identical cars. */
export function makeCar(kind: CarKind, color?: number): Group {
  const paint = color ?? defaults[kind]
  const key = kind + paint
  let mesh = bodies.get(key)
  if (!mesh) {
    const b = new Panels()
    chassis(b, paint, kind)
    if (kind === 'courier') courier(b, paint)
    else roof(b, paint, kind)
    mesh = b.mesh(kind !== 'traffic')
    bodies.set(key, mesh)
  }
  const car = new Group()
  car.add(shadow.clone(), mesh.clone())
  const rig: Motion = {}
  if (kind === 'hero') {
    rig.wheels = []
    for (const z of [-1.47, 1.47]) {
      for (const s of sides) {
        const hub = new Group()
        const wheel = wheelMesh.clone()
        wheel.scale.x = s
        hub.position.set(s * 0.98, 0.376, z)
        hub.add(wheel)
        rig.wheels.push(hub)
        car.add(hub)
      }
    }
    rig.turbo = thruster.clone()
    rig.stop = brakes.clone()
    rig.stop.visible = false
    car.add(rig.turbo, rig.stop, runningLights.clone())
  }
  if (kind === 'patrol') {
    rig.lights = siren.clone()
    car.add(rig.lights)
  }
  controls.set(car, rig)
  return car
}

export function animateCar(
  car: Group,
  time: number,
  speed: number,
  steering: number,
  boost: boolean,
  braking: boolean,
): void {
  const rig = controls.get(car)
  if (!rig) return
  if (rig.wheels) {
    const elapsed = Math.min(0.1, Math.max(0, time - (rig.last ?? time)))
    rig.last = time
    for (const hub of rig.wheels) {
      hub.rotation.y = hub.position.z < 0 ? -steering * 0.446 : 0
      hub.children[0].rotation.x -= (elapsed * speed) / 0.37
    }
  }
  if (rig.stop) rig.stop.visible = braking
  if (rig.turbo) {
    rig.turbo.visible = boost
    if (boost) rig.turbo.scale.z = 1.21 + 0.32 * Math.sin(time * 62) + 0.271 * Math.cos(time * 21)
  }
  if (rig.lights) rig.lights.scale.x = Math.sin(time * 18) < 0 ? -1 : 1
}
