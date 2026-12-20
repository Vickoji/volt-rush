import * as T from 'three'
import { packs, type Campaign } from './campaign'

// Bake the small parts into a single draw per kind. Directional tint gives the
// rubber, metal and reflective bands distinct faces without extra lights.
function model(kind: 'cone' | 'box' | 'cell') {
  const positions: number[] = [],
    colors: number[] = []
  const v = new T.Vector3()
  function add(geometry: T.BufferGeometry, tint: number, lit = true) {
    const { position, normal } = geometry.attributes
    const color = new T.Color(tint)
    for (let i = 0; i < (geometry.index?.count ?? position.count); i++) {
      const j = geometry.index?.getX(i) ?? i
      v.fromBufferAttribute(normal, j)
      const light = lit ? 0.72 + v.y * 0.28 - v.x * 0.19 + v.z * 0.09 : 1
      positions.push(position.getX(j), position.getY(j), position.getZ(j))
      colors.push(color.r * light, color.g * light, color.b * light)
    }
    geometry.dispose()
  }
  function box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    lit = true,
  ) {
    add(new T.BoxGeometry(w, h, d).translate(x, y, z), color, lit)
  }
  const rubber = 0x1d2032,
    white = 0xfff6df,
    orange = 0xff5d16
  if (kind === 'cone') {
    box(rubber, 0, -0.43, 0, 0.65, 0.08, 0.65)
    box(orange, 0, -0.385, 0, 0.58, 0.03, 0.58)
    const bands = [-0.37, -0.13, 0.01, 0.17, 0.3, 0.47]
    const radius = (y: number) => 0.157 - y * 0.21
    for (let i = 1; i < bands.length; i++) {
      const a = bands[i - 1],
        b = bands[i]
      add(
        new T.CylinderGeometry(radius(b), radius(a), b - a, 12, 1, i < 5).translate(0, (a + b) / 2, 0),
        i % 2 ? orange : white,
      )
    }
    add(new T.CylinderGeometry(0.038, 0.038, 0.006, 10).translate(0, 0.472, 0), rubber)
  } else if (kind === 'box') {
    box(0x505772, 0, 0, 0, 1.11, 0.84, 0.85)
    for (const side of [-1, 1]) {
      box(rubber, 0, side * 0.42, 0, 1.2, 0.1, 0.95)
      box(orange, 0, side * 0.29, 0, 1.13, 0.12, 0.88)
      box(rubber, 0, 0.06, side * 0.433, 0.34, 0.1, 0.02)
      box(0xc1c8d4, side * 0.56, 0, 0, 0.04, 0.69, 0.1)
      for (const z of [-0.41, 0.41]) {
        box(0x899bb2, side * 0.52, 0, z, 0.11, 0.88, 0.1)
      }
    }
  } else {
    // A luminous emergency power cell, with a medical cross on each face.
    box(0x027d85, 0, 0, 0, 0.85, 1.16, 0.85, false)
    for (const side of [-1, 1]) {
      box(0x123644, 0, side * 0.56, 0, 1, 0.23, 1)
      box(0x1affc7, 0, side * 0.5, 0, 1.02, 0.07, 1.02, false)
      for (const [w, h] of [
        [0.59, 0.16],
        [0.16, 0.59],
      ]) {
        box(0xeefffa, 0, 0, side * 0.427, w, h, 0.015, false)
        box(0xeefffa, side * 0.427, 0, 0, 0.015, h, w, false)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geometry
}

function haze() {
  const side = 32
  const pixels = new Uint8Array(side * side * 4)
  for (let i = 0; i < side * side; i++) {
    const r = Math.hypot((i % side) - 15.5, Math.floor(i / side) - 15.5) / 16
    pixels.set([255, 255, 255, Math.round(Math.max(0, 1 - r * r) ** 2 * 255)], i * 4)
  }
  const texture = new T.DataTexture(pixels, side, side)
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

const smokeCount = 30,
  sparkCount = 30,
  trailCount = 144
type Particle = {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  lifetime: number
  age: number
}
const particle = (): Particle => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, lifetime: 0, age: 0 })
function particles(count: number) {
  const geometry = new T.BufferGeometry()
  for (const [name, size] of [
    ['position', 3],
    ['color', 4],
  ] as const) {
    geometry.setAttribute(
      name,
      new T.BufferAttribute(new Float32Array(count * size), size).setUsage(T.DynamicDrawUsage),
    )
  }
  return geometry
}

export class RoadFX {
  private cones: T.InstancedMesh
  private boxes: T.InstancedMesh
  private shadows: T.InstancedMesh
  private cells: T.InstancedMesh
  private pools: T.InstancedMesh
  private tracks: T.InstancedMesh
  private puffs = Array.from({ length: smokeCount }, particle)
  private sparks = Array.from({ length: sparkCount }, particle)
  private smoke = particles(smokeCount)
  private streaks = particles(sparkCount * 2)
  private frame = new T.Object3D()
  private previous = [
    { x: 0, z: 0 },
    { x: 0, z: 0 },
  ]
  private tracking = false
  private lastCampaign?: Campaign['props']
  private lastHit = 0
  private nextTrack = 0
  private nextSmoke = 0
  private smokeClock = 0

  constructor(scene: T.Scene) {
    const texture = haze()
    const solid = new T.MeshBasicMaterial({ vertexColors: true })
    const ground = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const overlay = { transparent: true, depthWrite: false }
    function batch(geometry: T.BufferGeometry, material: T.Material, count: number) {
      const mesh = new T.InstancedMesh(geometry, material, count)
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.count = 0
      scene.add(mesh)
      return mesh
    }
    this.cones = batch(model('cone'), solid, 128)
    this.boxes = batch(model('box'), solid, 48)
    this.shadows = batch(
      ground,
      new T.MeshBasicMaterial({ ...overlay, color: 0x080c25, opacity: 0.82, map: texture }),
      176,
    )
    this.cells = batch(model('cell'), solid, packs.length)
    this.pools = batch(
      ground,
      new T.MeshBasicMaterial({
        ...overlay,
        map: texture,
        color: 0x00ffc2,
        opacity: 0.65,
        blending: T.AdditiveBlending,
      }),
      packs.length,
    )
    this.tracks = batch(
      ground,
      new T.MeshBasicMaterial({ ...overlay, color: 0x0d0a1b, opacity: 0.56 }),
      trailCount,
    )
    const smoke = new T.Points(
      this.smoke,
      new T.PointsMaterial({ ...overlay, vertexColors: true, size: 1.42, map: texture }),
    )
    const sparks = new T.LineSegments(
      this.streaks,
      new T.LineBasicMaterial({ ...overlay, vertexColors: true, blending: T.AdditiveBlending }),
    )
    smoke.frustumCulled = sparks.frustumCulled = false
    scene.add(smoke, sparks)
  }

  update(g: Campaign, dt: number) {
    const reset = this.lastCampaign !== g.props
    if (reset) {
      this.lastCampaign = g.props
      this.lastHit = this.nextTrack = this.tracks.count = this.smokeClock = 0
      this.tracking = false
      for (const a of [...this.sparks, ...this.puffs]) a.lifetime = 0
    }
    const f = this.frame
    this.cones.count = this.boxes.count = this.shadows.count = this.cells.count = this.pools.count = 0
    for (const a of g.props) {
      const dx = a.x - g.actor.x,
        dz = a.z - g.actor.z
      if (dx * dx + dz * dz > 140 * 140) continue
      const cone = a.kind === 'cone'
      // Rotate about the centre. On its side the cone rests on both the
      // rubber foot and the narrow tip instead of balancing in mid-air.
      const rot = a.rotation + (cone && a.rest && a.rotation ? 0.28 : 0)
      const s = Math.abs(Math.sin(rot)),
        c = Math.cos(rot)
      const support = cone
        ? Math.max(0.325 * s + 0.47 * c, 0.058 * s - 0.47 * c)
        : 0.475 * s + 0.47 * Math.abs(c)
      f.rotation.set(rot, 0, 0)
      f.position.set(a.x, a.y + support, a.z)
      f.scale.setScalar(1)
      f.updateMatrix()
      const mesh = cone ? this.cones : this.boxes
      mesh.setMatrixAt(mesh.count++, f.matrix)
      const spread = cone ? 1.25 : 2.2
      f.rotation.set(0, 0, 0)
      f.position.set(a.x, 0.016, a.z)
      f.scale.set(spread, 1, cone ? spread + s * 0.65 : 1.85)
      f.updateMatrix()
      this.shadows.setMatrixAt(this.shadows.count++, f.matrix)
    }
    for (let i = 0; i < packs.length; i++) {
      const a = packs[i]
      if (g.found.includes(i) || Math.hypot(a.x - g.actor.x, a.z - g.actor.z) > 165) continue
      f.scale.setScalar(1)
      f.position.set(a.x, 1.45 + Math.sin(g.time * 2.6) * 0.13, a.z)
      f.rotation.set(0, g.time, 0)
      f.updateMatrix()
      this.cells.setMatrixAt(this.cells.count++, f.matrix)
      f.position.y = 0.031
      f.scale.setScalar(6 + Math.sin(g.time * 2.6) * 0.48)
      f.updateMatrix()
      this.pools.setMatrixAt(this.pools.count++, f.matrix)
    }
    for (const mesh of [this.cones, this.boxes, this.shadows, this.cells, this.pools]) {
      mesh.instanceMatrix.needsUpdate = true
    }
    dt = Math.max(0, Math.min(0.15, dt))
    this.tires(g, dt)
    this.impact(g)
    this.advance(this.smoke, this.puffs, dt, false)
    this.advance(this.streaks, this.sparks, dt, true)
  }

  private tires(g: Campaign, dt: number) {
    const c = g.car
    if (!g.driving || c.drift < 0.16 || Math.abs(c.speed) < 2) {
      this.tracking = false
      return
    }
    this.smokeClock -= dt
    const f = this.frame
    const sin = Math.sin(c.yaw),
      cos = Math.cos(c.yaw)
    for (let i = 0; i < 2; i++) {
      const wheel = this.previous[i],
        side = i === 0 ? -0.97 : 0.97
      const x = c.x + side * cos - 1.47 * sin,
        z = c.z + side * sin + 1.47 * cos
      const dx = x - wheel.x,
        dz = z - wheel.z
      const distance = Math.hypot(dx, dz)
      if (this.tracking && distance >= 0.12 && distance < 10) {
        f.rotation.set(0, Math.atan2(dx, dz), 0)
        f.position.set(x - dx / 2, 0.012, z - dz / 2)
        f.scale.set(0.26, 1, distance + 0.02)
        f.updateMatrix()
        this.tracks.setMatrixAt(this.nextTrack, f.matrix)
        this.nextTrack = (this.nextTrack + 1) % trailCount
        this.tracks.count = Math.min(this.tracks.count + 1, trailCount)
        this.tracks.instanceMatrix.needsUpdate = true
      }
      if (!this.tracking || distance >= 0.12) {
        wheel.x = x
        wheel.z = z
      }
      if (this.smokeClock <= 0) {
        const puff = this.puffs[this.nextSmoke]
        this.nextSmoke = (this.nextSmoke + 1) % smokeCount
        puff.x = x
        puff.y = 0.19
        puff.z = z
        puff.vx = c.vx * 0.11 + side * 0.9
        puff.vy = 0.8 + Math.random()
        puff.vz = c.vz * 0.11
        puff.lifetime = 0.34 + c.drift * 0.42
        puff.age = 0
      }
    }
    if (this.smokeClock <= 0) this.smokeClock = 0.052
    this.tracking = true
  }

  private impact(g: Campaign) {
    const c = g.car
    if (g.hit > this.lastHit && g.driving) {
      const side = c.steering < 0 ? -1 : 1
      const sin = Math.sin(c.yaw),
        cos = Math.cos(c.yaw)
      for (const a of this.sparks) {
        const edge = side * (0.48 + Math.random() * 0.72)
        a.x = c.x + edge * cos + sin * 1.85
        a.y = 0.54
        a.z = c.z + edge * sin - cos * 1.85
        const lateral = side * (2 + Math.random() * 6)
        const back = (7 + Math.random() * 16) * Math.max(0.55, g.hit)
        a.vx = lateral * cos - sin * back
        a.vy = 0.5 + Math.random() * 5
        a.vz = lateral * sin + cos * back
        a.lifetime = 0.17 + Math.random() * 0.24
        a.age = 0
      }
    }
    this.lastHit = g.hit
  }

  private advance(geometry: T.BufferGeometry, list: Particle[], dt: number, spark: boolean) {
    const { position, color } = geometry.attributes
    let n = 0
    for (const a of list) {
      if (a.age >= a.lifetime) continue
      a.age += dt
      if (a.age >= a.lifetime) continue
      const alpha = 1 - a.age / a.lifetime
      if (spark) a.vy -= 9.81 * dt
      a.x += a.vx * dt
      a.z += a.vz * dt
      a.y += a.vy * dt
      if (a.y < 0) {
        a.y = 0
        a.vy *= -0.4
      }
      if (spark) {
        position.setXYZ(n, a.x - a.vx * 0.04, a.y - a.vy * 0.04, a.z - a.vz * 0.04)
        color.setXYZW(n++, 1, 0.24, 0.035, alpha * 0.6)
        position.setXYZ(n, a.x, a.y, a.z)
        color.setXYZW(n++, 1, 0.92, 0.5, alpha)
      } else {
        position.setXYZ(n, a.x, a.y, a.z)
        color.setXYZW(n++, 0.79, 0.82, 1, alpha * 0.45)
      }
    }
    if (n) {
      position.needsUpdate = true
      color.needsUpdate = true
    }
    geometry.setDrawRange(0, n)
  }
}
