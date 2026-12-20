// The street grid runs east (+x) and south (+z). Yaw is clockwise from north.
export type Actor = { x: number; z: number; yaw: number; speed: number }

const gap = (a: Actor, b: Actor) => Math.hypot(a.x - b.x, a.z - b.z)
const grid = (x: number) => Math.round(x / 100) * 100
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const quarter = Math.PI / 2
function inLane(x: number, z: number) {
  return (
    x >= -10 &&
    z >= -10 &&
    x <= 610 &&
    z <= 610 &&
    Math.min(Math.abs(grid(x) - x), Math.abs(grid(z) - z)) <= 10
  )
}

class Driver implements Actor {
  x = 0
  z = 0
  yaw = 0
  speed = 0
  slide = 0
  slideSpeed = 0
  stun = 0

  advance(dt: number, target: number, acceleration: number) {
    this.stun = Math.max(0, this.stun - dt)
    this.speed += clamp((this.stun ? 0 : target) - this.speed, -17 * dt, acceleration * dt)
  }

  // Damped return to lane after a glancing hit.
  sway(dt: number) {
    if (!this.slideSpeed && !this.slide) return
    this.slideSpeed -= (11 * this.slideSpeed + 24 * this.slide) * dt
    this.slide += this.slideSpeed * dt
    if (Math.abs(this.slideSpeed) + Math.abs(this.slide) < 0.001) this.slideSpeed = this.slide = 0
    const x = this.x + this.slide * Math.cos(this.yaw)
    const z = this.z + this.slide * Math.sin(this.yaw)
    if (inLane(x, z)) {
      this.x = x
      this.z = z
    }
  }
}

// Distance along a rounded block perimeter. Pedestrians and cars share the same
// construction, with different offsets from the curb and different turn radii.
class Loop extends Driver {
  private length: number
  private travel: number
  private readonly arc: number
  private left: number
  private top: number
  private width: number
  private depth: number
  private radius: number
  private clockwise: boolean
  cruise: number
  junction = 0
  distance = 0

  constructor(
    left: number,
    top: number,
    width: number,
    depth: number,
    radius: number,
    clockwise: boolean,
    cruise: number,
    phase: number,
  ) {
    super()
    this.left = left
    this.top = top
    this.width = width
    this.depth = depth
    this.radius = radius
    this.clockwise = clockwise
    this.cruise = cruise
    this.arc = quarter * radius
    this.length = 2 * (width + depth + 2 * this.arc)
    this.travel = phase * this.length
    this.speed = cruise
    this.move(0)
  }

  move(dt: number) {
    const sign = this.clockwise ? 1 : -1
    this.travel = (this.travel + this.length + sign * this.speed * dt) % this.length
    const bottom = this.travel >= this.length / 2
    const s = this.travel - (bottom ? this.length / 2 : 0)
    const side = s >= this.width + this.arc
    const along = s - (side ? this.width + this.arc : 0)
    const straight = side ? this.depth : this.width
    const t = clamp(along - straight, 0, this.arc) / this.radius
    const angle = (side ? Math.PI : quarter) + t
    const dx = (side ? this.width : Math.min(this.width, along)) - this.radius * Math.cos(angle)
    const dz = (side ? Math.min(this.depth, along) : 0) - this.radius * Math.sin(angle)
    this.x = this.left + (bottom ? this.width - dx : dx)
    this.z = this.top + (bottom ? this.depth - dz : dz)
    this.yaw = angle + (bottom === this.clockwise ? Math.PI : 0)
    this.sway(dt)
  }
}

// Next reachable intersection. If the target is in our street we can cut
// directly across lanes. Otherwise turn onto the target's street, using a
// cross street to bridge parallel avenues.
function intercept(car: Actor, target: Actor) {
  const x = grid(car.x),
    z = grid(car.z)
  const tx = grid(target.x),
    tz = grid(target.z)
  const ns = Math.abs(car.x - x) < 8
  const ew = Math.abs(car.z - z) < 8
  const destNS = Math.abs(target.x - tx) <= 15
  const destEW = Math.abs(target.z - tz) <= 15
  if ((ns && destNS && x === tx) || (ew && destEW && z === tz)) return target
  if (ns && destEW) return { x, z: tz }
  if (ew && destNS) return { x: tx, z }
  if (ns || (!ew && Math.abs(car.x - x) < Math.abs(car.z - z))) return { x, z: grid(target.z) }
  return { x: grid(target.x), z }
}

class Patrol extends Driver {
  private centerX: number
  private centerZ: number
  constructor(player: Actor, index: number, others: Actor[]) {
    super()
    // Pick a point on a real road, preferably behind or flanking the player.
    let best = Infinity
    const angle = player.yaw + Math.PI + [0, -1.4, 1.4][index]
    for (let i = 0; i < 48; i++) {
      const theta = (i * Math.PI) / 24
      for (const radius of [52, 68]) {
        const px = player.x + Math.sin(theta) * radius
        const pz = player.z - Math.cos(theta) * radius
        const x = i % 2 ? grid(px) : px
        const z = i % 2 ? pz : grid(pz)
        const d = Math.hypot(x - player.x, z - player.z)
        if (d < 46 || d > 79 || !inLane(x, z)) continue
        let score = Math.hypot(player.x + Math.sin(angle) * 60 - x, player.z - Math.cos(angle) * 60 - z)
        for (const other of others) if (Math.hypot(x - other.x, z - other.z) < 10) score += 1000
        if (score < best) {
          this.x = x
          this.z = z
          best = score
        }
      }
    }
    this.centerX = this.x
    this.centerZ = this.z
    const next = intercept(this, player)
    this.yaw = Math.atan2(next.x - this.x, this.z - next.z)
    this.speed = 14
  }
  chase(dt: number, player: Actor, heat: number, team: Actor[]) {
    this.x = this.centerX
    this.z = this.centerZ
    const next = intercept(this, player)
    const heading = Math.atan2(next.x - this.x, this.z - next.z)
    const turn = Math.atan2(Math.sin(heading - this.yaw), Math.cos(heading - this.yaw))
    this.yaw += clamp(turn, -3.8 * dt, 3.8 * dt)
    const dx = Math.sin(this.yaw),
      dz = -Math.cos(this.yaw)
    const distance = gap(this, player)
    // Brake into a stop beside a pinned driver instead of continuously shunting the car.
    let limit = Math.min(21 + heat, Math.abs(player.speed) + Math.sqrt(26 * Math.max(0, distance - 5)))
    for (const other of team) {
      if (other === this || gap(this, other) > 6) continue
      if ((other.x - this.x) * dx + (other.z - this.z) * dz > 0) limit = 0
    }
    this.advance(dt, limit * Math.max(0, Math.cos(turn)), 9)
    const step = Math.min(this.speed * dt, Math.max(0, distance - 4.6))
    if (inLane(this.x + dx * step, this.z)) this.x += dx * step
    if (inLane(this.x, this.z + dz * step)) this.z += dz * step
    this.centerX = this.x
    this.centerZ = this.z
    this.sway(dt)
  }
}

export class Streets {
  private readonly traffic: Loop[] = []
  private readonly locals: Loop[] = []
  private readonly team: Patrol[] = []
  private readonly crossings = new Map<number, Loop>()
  readonly cars: Actor[] = this.traffic
  readonly walkers: Actor[] = this.locals
  readonly patrols: Actor[] = this.team

  constructor() {
    // Pairs circulate in opposite directions, each keeping to its right.
    for (let i = 0; i < 28; i++) {
      const p = Math.floor(i / 2)
      const left = (p * 3) % 5,
        top = (p * 2 + Math.floor(p / 5)) % 5
      const width = 2 + ((p + 2) % (5 - left)),
        depth = 2 + ((p * 3 + 1) % (5 - top))
      const clockwise = i % 2 === 0
      const lane = p % 2 ? 3.4 : 7.4
      let phase = (i * 0.618034 + 0.103) % 1
      for (let attempt = 0; attempt < 50; attempt++) {
        const car = new Loop(
          left * 100 + 12.5,
          top * 100 + 12.5,
          width * 100 - 25,
          depth * 100 - 25,
          12.5 + (clockwise ? -lane : lane),
          clockwise,
          9 + ((i * 5) % 7),
          phase,
        )
        if (Math.hypot(car.x - 203, car.z - 469) > 30 && !this.traffic.some((a) => gap(car, a) < 20)) {
          this.traffic.push(car)
          break
        }
        phase = (phase + 0.137) % 1
      }
    }
    for (let i = 0; i < 54; i++) {
      const block = (i * 23) % 36
      this.locals.push(
        new Loop(
          (block % 6) * 100 + 18,
          Math.floor(block / 6) * 100 + 18,
          64,
          64,
          3.5,
          i % 3 !== 0,
          1.05 + (i % 8) * 0.1,
          (i * 0.682327) % 1,
        ),
      )
    }
  }

  bump(actor: Actor, sideways: number) {
    if (!(actor instanceof Driver) || actor.stun > 0) return
    actor.speed *= 0.45
    actor.slideSpeed = clamp(sideways, -15, 15)
    actor.stun = 0.32
  }

  step(dt: number, player: Actor, heat: number) {
    const count = clamp(Math.floor(heat), 0, 3)
    while (this.team.length > count) this.team.pop()
    while (this.team.length < count)
      this.team.push(new Patrol(player, this.team.length, [...this.traffic, ...this.team]))
    for (const patrol of this.team) patrol.chase(dt, player, count, this.team)
    for (const local of this.locals) local.move(dt)

    // Resolve junctions in two passes so that the front of each queue
    // always has priority, regardless of vehicle creation order.
    this.crossings.clear()
    for (const car of this.traffic) {
      const x = grid(car.x),
        z = grid(car.z)
      car.distance = Math.max(Math.abs(car.x - x), Math.abs(car.z - z))
      car.junction = (z * 7 + x) / 100
      if (car.distance > 26) continue
      const owner = this.crossings.get(car.junction)
      if (!owner || owner.distance > car.distance) this.crossings.set(car.junction, car)
    }
    for (const car of this.traffic) {
      let target = car.cruise
      const owner = this.crossings.get(car.junction)
      if (owner !== car && car.distance < 26 && car.distance > 12) {
        const departing =
          (car.x - grid(car.x)) * Math.sin(car.yaw) - (car.z - grid(car.z)) * Math.cos(car.yaw) > 0
        if (!departing) target = clamp((car.distance - 16) * 1.4, 0, target)
      }
      const dx = Math.sin(car.yaw),
        dz = -Math.cos(car.yaw)
      const yieldTo = (a: Actor) => {
        const x = a.x - car.x,
          z = a.z - car.z
        const along = x * dx + z * dz
        if (along > 0 && along < 20 && Math.abs(x * dz - z * dx) < 2.8)
          target = clamp((along - 5) * 1.6, 0, target)
      }
      yieldTo(player)
      for (const a of this.traffic) if (a !== car) yieldTo(a)
      for (const a of this.team) yieldTo(a)
      car.advance(dt, target, 4)
      car.move(dt)
    }
  }
}
