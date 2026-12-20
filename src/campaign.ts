import { Motor, allowed, type DriverInput } from './motion'
import { Streets, type Actor } from './streetAI'
import type { Soundtrack } from './audio'

export type Point = { x: number; z: number }
export const dist = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.z - q.z)
const road = (v: number) => Math.round(v / 100) * 100
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const district = (p: Point) =>
  p.x < 170 ? 'Port Vale' : p.x > 430 ? 'Sakura Park' : p.z < 300 ? 'Neon Heights' : 'Midtown'
export const angle = (p: Point, q: Point) => Math.atan2(q.x - p.x, p.z - q.z)
export const delta = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const p = (x: number, z: number) => ({ x, z })
const pose = (x: number, z: number, yaw = 0): Actor => ({ x, z, yaw, speed: 0 })
const point = (q: Point) => p(q.x, q.z)
export const gates = [p(400, 300), p(600, 300), p(600, 100), p(300, 100), p(300, 200)]
export const packs = [
  p(0, 300),
  p(500, 600),
  p(500, 0),
  p(300, 400),
  p(0, 0),
  p(100, 600),
  p(400, 0),
  p(600, 500),
]
const route = [p(208, 234), p(208, 103), p(403, 103), p(403, 397), p(197, 397), p(197, 103)]
const ren = p(90, 200),
  vale = p(308, 152),
  garage = p(400, 503)
export const paints = [
  { name: 'Solar', color: 0xffcd0e, price: 0 },
  { name: 'Lagoon', color: 0x1fe3cd, price: 500 },
  { name: 'Ember', color: 0xff443a, price: 1250 },
  { name: 'Pearl', color: 0xf4f3f1, price: 2500 },
  { name: 'Ultraviolet', color: 0x954fff, price: 4500 },
  { name: 'Sakura', color: 0xff579c, price: 8000 },
]
export const chapters = [
  'Dead Air',
  'The Red Van',
  'Blood Ties',
  'Live Wire',
  'The Last Word',
  'After Hours',
]
export const objectives = [
  'Get into the yellow coupe',
  'Drive to the Midtown relay',
  'Stay within 45 m of the red van',
  'Pick up Ren at Port Vale',
  'Take Ren to the safe house',
  'Charge the five relays',
  'Meet Vale on foot',
  'Race to the broadcast tower',
  'Explore Kairo Bay',
]
export type Cast = 'Mira' | 'Volt' | 'Ren' | 'Vale'
type Line = [Cast, string]
const briefings: Line[][] = [
  [
    [
      'Mira',
      'Volt, your brother called from a payphone. He said, “If the lights go out, look for my car.”',
    ],
    ['Volt', 'Ren never lets me drive it. Where is he?'],
    [
      'Mira',
      'Missing. But his coupe is still here. Take it north to the relay. I can pull the last call from there.',
    ],
  ],
  [],
  [
    ['Ren', 'Volt, it’s me. I caught Vale cutting power to the hospital. I got his orders on tape.'],
    ['Mira', 'That red van just took the recording! Get close. I need four seconds to copy it.'],
  ],
  [
    ['Mira', 'Got it. Listen to the end.'],
    ['Ren', 'They left me by the old ferry stop. I can see the wheel. Please hurry.'],
    ['Volt', 'Port Vale. Hang on, little brother.'],
  ],
  [
    ['Ren', 'You came. I thought you’d run after they put your face on the news.'],
    ['Volt', 'And miss a chance to drive your car? Get in.'],
    [
      'Mira',
      'Two of Vale’s patrols are closing in. Drive to my safe house in Midtown. Don’t let them pin you down.',
    ],
  ],
  [
    [
      'Ren',
      'Vale’s making the city pay for power it already owns. The hospital has two minutes on backup.',
    ],
    ['Volt', 'My suit can power a block for a week. Can we run it through the car?'],
    ['Mira', 'Already wired it up. Drive through all five relays before the backup dies.'],
  ],
  [
    ['Mira', 'The hospital is back online. You did it.'],
    ['Vale', 'I have an offer for you, Volt. No cameras. Come meet me at my tower. On foot.'],
  ],
  [
    [
      'Vale',
      'Give me the tape and I’ll let Ren walk. Put it on the air and I’ll tell every patrol in the city where to find him.',
    ],
    ['Ren', 'It’s your call, big brother. I trust you.'],
  ],
  [],
]
const ends: Line[][] = [
  [
    [
      'Mira',
      'Every screen in Kairo Bay is playing that tape. Vale’s own guards just walked him out in cuffs.',
    ],
    ['Ren', 'They cleared my name. Listen… the whole street is cheering.'],
    ['Volt', 'Next time you call, let’s just go for a drive.'],
  ],
  [
    ['Ren', 'The ferry’s pulling away. Vale thinks I gave up the only copy.'],
    ['Mira', 'Then what’s in my inbox?'],
    ['Ren', 'A little insurance. If he cuts power again, send it to everyone.'],
  ],
]

// The grid has no one-way streets. Compare the routes through each possible
// cross street, including the two L turns when endpoints share a junction.
export function navigate(a: Actor, b: Point) {
  const ax = road(a.x),
    az = road(a.z),
    bx = road(b.x),
    bz = road(b.z)
  let best = Infinity,
    result: Point[] = []
  const consider = (...points: Point[]) => {
    let cost = 0,
      last: Point = a
    const out = [point(a)]
    for (const q of [...points, point(b)]) {
      const len = dist(last, q)
      if (len < 0.1) continue
      if (out.length === 1 && len > 10) cost += 12 * (1 - Math.cos(angle(last, q) - a.yaw))
      cost += len
      last = q
      out.push(q)
    }
    if (cost < best) {
      best = cost
      result = out
    }
  }
  const ns = Math.abs(ax - a.x) <= 13,
    ew = Math.abs(az - a.z) <= 13
  const toNS = Math.abs(bx - b.x) <= 13,
    toEW = Math.abs(bz - b.z) <= 13
  if ((ns && toNS && ax === bx) || (ew && toEW && az === bz)) consider()
  if (ns && toEW) consider(p(ax, bz))
  if (ew && toNS) consider(p(bx, az))
  for (let n = 0; n <= 600; n += 100) {
    if (ns && toNS) consider(p(ax, n), p(bx, n))
    if (ew && toEW) consider(p(n, az), p(n, bz))
  }
  if (result.length === 0) return [point(a), point(b)]
  return result
}

export type Save = { stage: number; choice: 0 | 1; found: number[]; chosen?: boolean; paint?: number }
export type Prop = Point & {
  kind: 'cone' | 'box'
  y: number
  vx: number
  vy: number
  vz: number
  spin: number
  rotation: number
  rest: boolean
}
const newProps = () => {
  const items: Prop[] = []
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 6; j++) {
      const side = (i + j) % 2 === 0 ? -1 : 1
      for (let n = 0; n < 4; n++)
        items.push({
          x: i * 100 + side * (9 - n * 0.9),
          z: j * 100 + 34 + 3 * n,
          kind: n === 0 ? 'box' : 'cone',
          y: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          rotation: 0,
          spin: 0,
          rest: true,
        })
    }
  return items
}
const stopped: DriverInput = { gas: 0, steer: 0, boost: false, brake: false }
export class Campaign {
  stage = 0
  choice: 0 | 1 = 0
  found: number[] = []
  car = new Motor(203, 469)
  foot = pose(202, 475)
  van = pose(208, 234)
  streets = new Streets()
  props = newProps()
  driving = false
  time = 0
  gate = 0
  scan = 0
  clock = 0
  pinned = 0
  health = 100
  flash = 0
  hit = 0
  msg = ''
  msgTime = 0
  failed = ''
  lines: Line[] = []
  waypoint?: Point
  saved: Save
  paint = 0
  cleared = 0
  private leg = 1
  private lastBump = 0
  private delay = 0
  private vanWait = 0
  constructor(
    save?: Save,
    private audio?: (key: Parameters<Soundtrack['play']>[0]) => void,
    private persist?: (s: Save) => void,
  ) {
    this.saved = save ?? { stage: 0, choice: 0, found: [] }
    this.restore()
  }
  get actor(): Actor {
    return this.driving ? this.car : this.foot
  }
  get chapter() {
    return [0, 0, 1, 2, 2, 3, 4, 4, 5][this.stage]
  }
  get objective() {
    if (this.stage === 0 && this.paint) return 'Get into the coupe'
    if (!this.driving && ![0, 6, 8].includes(this.stage)) return 'Return to the coupe'
    if (this.stage === 7 && this.choice) return 'Get Ren to the ferry'
    if (this.stage === 8 && this.waypoint) return 'Drive to your waypoint'
    return objectives[this.stage]
  }
  get reward() {
    return [0, 0, 500, 1250, 1250, 2500, 4500, 4500, 8000][this.stage] + this.found.length * 250
  }
  get heat() {
    return this.lines.length || this.delay > 0
      ? 0
      : this.stage === 4
        ? 2
        : this.stage === 5
          ? 1
          : this.stage === 7 && (this.driving || this.clock < 95)
            ? 3
            : 0
  }
  get target(): Point | undefined {
    if (!this.driving && this.stage !== 6 && this.stage !== 8) return this.car
    switch (this.stage) {
      case 1:
        return p(203, 300)
      case 2:
        return this.van
      case 3:
        return ren
      case 4:
        return garage
      case 5:
        return gates[this.gate]
      case 6:
        return vale
      case 7:
        return this.choice ? p(0, 400) : p(600, 0)
      case 8:
        return this.waypoint
    }
  }
  get path() {
    return this.target ? navigate(this.actor, this.target) : []
  }
  get action() {
    if (this.stage === 6 && !this.driving && dist(this.foot, vale) < 8) return 'Talk to Vale'
    if (this.driving) return Math.abs(this.car.speed) > 4 ? 'Brake to exit' : 'Exit car'
    return dist(this.foot, this.car) < 8 ? 'Enter car' : ''
  }
  get cast() {
    return this.stage === 0 ? 'mira' : this.stage === 3 ? 'ren' : this.stage === 6 ? 'vale' : undefined
  }
  get npc() {
    return this.stage === 0 ? p(205.3, 470.5) : this.stage === 3 ? ren : vale
  }
  get ending() {
    return this.choice ? 'The last ferry' : 'On the record'
  }
  respray(index: number) {
    if (!paints[index] || paints[index].price > this.reward) return
    this.paint = index
    this.checkpoint()
  }
  private checkpoint() {
    this.saved = {
      paint: this.paint,
      stage: this.stage,
      choice: this.choice,
      found: [...this.found],
      chosen: this.stage === 7 && (this.lines.length === 0 || this.saved.chosen),
    }
    this.persist?.(this.saved)
  }
  restore() {
    this.stage = this.saved.stage
    this.cleared = 0
    this.found = [...this.saved.found]
    this.choice = this.saved.choice
    this.paint = paints[this.saved.paint ?? 0]?.price <= this.reward ? (this.saved.paint ?? 0) : 0
    this.streets = new Streets()
    this.props = newProps()
    this.leg = 1
    this.van = pose(208, 234)
    this.gate = this.scan = this.pinned = this.hit = this.lastBump = this.vanWait = this.flash = 0
    this.failed = this.msg = ''
    this.waypoint = undefined
    this.health = 100
    this.driving = this.stage !== 0 && this.stage !== 7
    const places = [
      pose(203, 469),
      pose(203, 469),
      pose(203, 300),
      pose(203, 100, -Math.PI / 2),
      pose(97, 200, Math.PI / 2),
      pose(403, 500),
      pose(303, 200),
      pose(303, 154),
      pose(203, 469),
    ]
    const at = places[this.stage]
    this.car.reset(at.x, at.z, at.yaw)
    this.foot = pose(at.x - 1, at.z + 6)
    this.brief(false)
    if (this.stage === 7 && this.saved.chosen) this.lines = []
  }
  private brief(advance: boolean) {
    this.delay = 2.5
    this.clock = this.stage === 5 ? 120 : this.stage === 7 ? 95 : 0
    this.lines = this.stage === 8 ? (advance ? [...ends[this.choice]] : []) : [...briefings[this.stage]]
    if (this.lines.length) this.audio?.('radio')
    if (advance) {
      this.checkpoint()
      this.audio?.(this.stage === 8 ? 'victory' : 'level')
    }
  }
  private next() {
    const previous = this.reward
    this.stage++
    this.cleared = this.reward - previous
    this.health = 100
    this.pinned = 0
    this.car.reset(this.car.x, this.car.z, this.car.yaw)
    this.streets.step(0, this.actor, 0)
    this.brief(true)
  }
  speak(choice?: 0 | 1) {
    if (!this.lines.length) return
    if (this.lines.length === 1 && this.stage === 7) {
      if (choice === undefined) return
      this.choice = choice
      this.saved.chosen = true
      this.checkpoint()
    }
    this.lines.shift()
    if (this.lines.length) this.audio?.('radio')
    else if (this.stage === 8) this.notify('Story complete  ·  Free roam unlocked', 6)
  }
  notify(s: string, seconds = 3) {
    this.msg = s
    this.msgTime = seconds
  }
  interact() {
    if (this.lines.length || this.failed) return
    if (this.driving) {
      if (Math.abs(this.car.speed) > 4) {
        this.notify('Slow down to get out')
        return
      }
      this.car.reset(this.car.x, this.car.z, this.car.yaw)
      const c = this.car
      this.foot = pose(c.x, c.z, c.yaw)
      for (const sign of [-1, 1]) {
        const x = c.x + Math.cos(c.yaw) * 2.2 * sign,
          z = c.z + Math.sin(c.yaw) * 2.2 * sign
        if (allowed(x, z, 0.35)) {
          this.foot.x = x
          this.foot.z = z
          break
        }
      }
      this.driving = false
    } else if (this.stage === 6 && dist(this.foot, vale) < 8) {
      this.next()
    } else if (dist(this.foot, this.car) < 8) {
      this.driving = true
      this.audio?.('start')
      if (this.stage === 0) this.next()
    } else this.notify('Move closer to the coupe')
  }
  recover() {
    const c = this.car,
      x = road(c.x),
      z = road(c.z)
    const north = Math.abs(c.x - x) < Math.abs(c.z - z)
    const dest = this.path.find((q) => dist(c, q) > 15)
    const dir = dest ? angle(c, dest) : c.yaw
    c.reset(
      north ? x : c.x,
      north ? c.z : z,
      north ? (Math.cos(dir) > 0 ? 0 : Math.PI) : Math.sin(dir) > 0 ? Math.PI / 2 : -Math.PI / 2,
    )
    const offset = allowed(c.x, c.z + 4, 0.5) ? 4 : -4
    this.foot = pose(c.x, c.z + offset, c.yaw)
    this.notify('Back on the road')
  }
  private moveVan(dt: number) {
    const van = this.van,
      goal = route[this.leg]
    const d = dist(van, goal)
    const velocity = dist(van, this.car) > 130 ? 6 : 13
    van.speed = Math.min(velocity, van.speed + dt * 6)
    van.yaw += delta(angle(van, goal) - van.yaw) * Math.min(1, dt * 5)
    const amount = Math.min(1, (van.speed * dt) / Math.max(0.01, d))
    van.x += (goal.x - van.x) * amount
    van.z += (goal.z - van.z) * amount
    if (d < 1) this.leg = this.leg === route.length - 1 ? 2 : this.leg + 1
  }
  private contact(other: Actor) {
    const c = this.car,
      dx = c.x - other.x,
      dz = c.z - other.z
    if (dx * dx + dz * dz > 28) return
    // Project each vehicle's rounded nose and flank onto the contact normal.
    const distance = Math.max(0.01, Math.hypot(dx, dz)),
      nx = dx / distance,
      nz = dz / distance
    const radius = (a: number) => 1.05 + 1.25 * Math.abs(Math.sin(a) * nx - Math.cos(a) * nz)
    if (distance > radius(c.yaw) + radius(other.yaw)) return
    const closing =
      (Math.sin(other.yaw) * other.speed - c.vx) * nx + (-Math.cos(other.yaw) * other.speed - c.vz) * nz
    if (closing < 0.2) return
    const impulse = Math.min(24, closing * 0.59)
    c.impulse(nx * impulse, nz * impulse)
    this.streets.bump(other, -impulse * (nx * Math.cos(other.yaw) + nz * Math.sin(other.yaw)))
    this.damage(impulse)
  }
  private damage(force: number) {
    if (force < 5 || this.lastBump > 0) return
    this.lastBump = 0.65
    this.hit = Math.min(1, force / 28)
    this.audio?.('bump')
    this.health = Math.max(0, this.health - Math.round(Math.max(0, force - 7) * 0.85))
    if (this.health <= 0) {
      if (this.stage === 8) {
        this.health = 100
        this.recover()
      } else this.failed = 'Your coupe took too much damage.'
    }
  }
  private objects(dt: number) {
    const c = this.car
    for (const a of this.props) {
      const dx = a.x - c.x,
        dz = a.z - c.z
      if (this.driving && dx * dx + dz * dz < 10 && a.y < 1.2) {
        const side = Math.cos(c.yaw) * dx + Math.sin(c.yaw) * dz
        if (
          Math.abs(side) < 1.42 &&
          Math.abs(dx * Math.sin(c.yaw) - dz * Math.cos(c.yaw)) < 2.61 &&
          Math.abs(c.speed) > 2 &&
          a.rest
        ) {
          a.rest = false
          const mass = a.kind === 'box' ? 0.53 : 0.85
          a.vx = c.vx * mass + side * 4
          a.vz = c.vz * mass + side * 2
          a.vy = Math.min(10, Math.abs(c.speed) * 0.32 + 1.5)
          a.spin = side * 5 + 4
          c.impulse(-c.vx * (1 - mass) * 0.08, -c.vz * (1 - mass) * 0.08)
          if (this.lastBump <= 0) {
            this.audio?.('bump')
            this.lastBump = 0.15
          }
        }
      }
      if (a.rest) continue
      a.vy -= 9.81 * dt
      a.y += a.vy * dt
      a.x += a.vx * dt
      a.z += a.vz * dt
      a.rotation += a.spin * dt
      if (!allowed(a.x, a.z, -0.5)) {
        a.x -= a.vx * dt
        a.z -= a.vz * dt
        a.vx *= -0.45
        a.vz *= -0.45
      }
      if (a.y <= 0) {
        a.y = 0
        a.vy *= -0.36
        a.vx *= 0.71
        a.vz *= 0.71
        a.spin *= 0.62
        if (a.vy < 0.45) {
          a.rest = true
          a.rotation = a.kind === 'box' ? 0 : Math.PI * 0.5
        }
      }
    }
  }
  step(dt: number, input: DriverInput = stopped) {
    if (this.failed || this.lines.length) return
    this.time += dt
    this.lastBump -= dt
    this.msgTime -= dt
    this.hit = Math.max(0, this.hit - dt * 2.7)
    this.flash = Math.max(0, this.flash - dt)
    if (this.driving) {
      this.car.step(dt, input)
      this.damage(this.car.impact)
    } else {
      const a = this.foot
      a.yaw += input.steer * dt * 2.5
      a.speed = input.gas * (input.boost ? 8.6 : 4.6)
      const x = a.x + Math.sin(a.yaw) * a.speed * dt,
        z = a.z - Math.cos(a.yaw) * a.speed * dt
      if (allowed(x, a.z, 0.45) && dist({ x, z: a.z }, this.car) > 1.6) a.x = x
      if (allowed(a.x, z, 0.45) && dist({ x: a.x, z }, this.car) > 1.6) a.z = z
    }
    this.delay -= dt
    const c = this.car
    this.streets.step(dt, this.actor, this.heat)
    if (this.driving) for (const a of [...this.streets.cars, ...this.streets.patrols]) this.contact(a)
    this.objects(dt)
    if (this.failed) return
    for (let i = 0; i < packs.length; i++)
      if (!this.found.includes(i) && dist(this.actor, packs[i]) < 6) {
        this.found.push(i)
        this.health = 100
        c.charge = 1
        this.audio?.('pickup')
        this.notify('Power cell  ·  +$250  ·  Repaired')
        this.checkpoint()
      }
    if (this.heat) {
      const caught = this.streets.patrols.some((a) => dist(a, this.actor) < 10)
      this.pinned = clamp(this.pinned + (caught && Math.abs(this.actor.speed) < 6 ? dt : -2 * dt), 0, 6)
      if (this.pinned >= 6) {
        this.failed = 'Vale’s patrol boxed you in.'
        return
      }
    }
    if (this.clock > 0 && (this.driving || this.stage === 5 || this.clock < 95)) {
      this.clock = Math.max(0, this.clock - dt)
      if (this.clock === 0) {
        this.failed = this.stage === 5 ? 'The backup power ran out.' : 'You missed the rendezvous.'
        return
      }
    }
    if (this.stage === 2) {
      this.moveVan(dt)
      if (this.driving) this.contact(this.van)
      const d = dist(c, this.van)
      this.scan = clamp(this.scan + (d <= 45 && this.driving ? dt : -dt * 0.24), 0, 4)
      this.vanWait = d > 190 ? this.vanWait + dt : 0
      if (this.vanWait >= 8) {
        this.failed = 'The van got out of radio range.'
        return
      }
      if (this.scan >= 4 && !this.failed) this.next()
      return
    }
    if (this.stage === 8 && this.waypoint && dist(this.actor, this.waypoint) < 12) {
      this.waypoint = undefined
      this.notify('Waypoint reached')
    }
    if (!this.driving || !this.target) return
    if (this.stage === 6) {
      if (dist(c, vale) < 15 && this.msgTime <= 0) this.notify('Stop and get out to meet Vale')
      return
    }
    if (dist(c, this.target) < (this.stage === 3 ? 16 : 15)) {
      if (this.stage === 5) {
        this.gate++
        this.flash = 0.6
        this.audio?.('pickup')
        if (this.gate < gates.length) return
      }
      if (this.stage > 0 && this.stage < 8) this.next()
    }
  }
}
