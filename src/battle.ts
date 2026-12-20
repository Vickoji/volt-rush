import type { FoeKind } from './foes'
import type { Soundtrack } from './audio'

export type Point = { x: number; y: number }
export type Phase = 'flying' | 'upgrade' | 'victory' | 'defeat'
type Foe = Point & {
  kind: FoeKind
  radius: number
  age: number
  speed: number
  lane: number
  hp: number
  max: number
  hit: number
  shot: number
  pattern: number
}
type Shot = Point & { vx: number; vy: number; power: number; hostile: boolean }
type Effect = Point & {
  kind: 'impact' | 'boom' | 'nova' | 'word' | 'spark'
  hue: string
  age: number
  text: string
}
export const districts = ['Neon Crossing', 'Skyline Siege', 'Null Engine']
export const perks = [
  { name: 'Split shot', detail: 'Fire two extra bolts in a fan.', symbol: 'split' },
  { name: 'Iron heart', detail: 'Gain two hearts and heal fully.', symbol: 'heart' },
  { name: 'Flash step', detail: 'Cut Rush cooldown in half.', symbol: 'rush' },
  { name: 'Overclock', detail: 'Fire 50% faster against the boss.', symbol: 'rapid' },
  { name: 'Second wind', detail: 'Heal fully and gain three hearts.', symbol: 'heart' },
  { name: 'Supernova', detail: 'Charge twice as fast. Start full.', symbol: 'nova' },
]
const lives = { scout: 2, gunner: 4, brute: 7, boss: 195 }
const radii = { scout: 24, gunner: 32, brute: 42, boss: 98 }
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b))
const near = (a: Point, b: Point, r: number) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r

// Coordinates are virtual pixels. A portrait screen adds sky above and below the action.
export class Battle {
  w = 1280
  h = 720
  phase: Phase = 'flying'
  wave = 0
  total = 0
  clock = 0
  score = 0
  kills = 0
  combo = 0
  longest = 0
  streak = 0
  maxHp = 6
  hp = 6
  energy = 0
  shield = 0
  cooldown = 0
  rushDelay = 2.5
  rushing = 0
  nova = 0
  hurt = 0
  shake = 0
  split = false
  rapid = false
  boosted = false
  x = 260
  y = 360
  tilt = 0
  dx = 0
  dy = 0
  aim?: Point
  foes: Foe[] = []
  shots: Shot[] = []
  effects: Effect[] = []
  drops: (Point & { life: number })[] = []
  beam?: { y: number; time: number }
  private fire = 0
  private spawnIn = 0.5
  private group = 0
  private effectsCue: Soundtrack['play']
  constructor(cue: Soundtrack['play'] = () => {}) {
    this.effectsCue = cue
  }
  get top() {
    return Math.max(88, this.h * 0.155)
  }
  get floor() {
    return this.h - Math.max(94, this.h * 0.19)
  }
  get mid() {
    return (this.top + this.floor) / 2
  }
  get duration() {
    return this.wave === 0 ? 22 : 26
  }
  get boss() {
    return this.foes.find((f) => f.kind === 'boss')
  }
  get rushX() {
    return (
      this.x +
      (this.rushing > 0 ? Math.sin((Math.PI * this.rushing) / 0.44) * (this.w - this.x - 55) : 0)
    )
  }
  get multiplier() {
    return Math.min(6, 1 + Math.floor(this.combo / 4))
  }
  get travel() {
    return this.w / 1280
  }
  resize(w: number, h: number) {
    const sx = w / this.w,
      sy = h / this.h
    const move = (p: Point) => {
      p.x *= sx
      p.y *= sy
    }
    move(this)
    this.aim = undefined
    for (const f of this.foes) {
      move(f)
      f.lane *= sy
    }
    for (const s of this.shots) {
      move(s)
      s.vx *= sx
      s.vy *= sy
    }
    for (const d of this.drops) move(d)
    this.effects.forEach(move)
    if (this.beam) this.beam.y *= sy
    this.w = w
    this.h = h
    this.y = clamp(this.y, this.top, this.floor)
  }
  private spawn(kind: FoeKind, lane: number, delay = 0) {
    const y = this.top + (this.floor - this.top) * lane
    const speed = { scout: 270 + this.wave * 46, brute: 208, gunner: 188, boss: 0 }[kind]
    this.foes.push({
      kind,
      x: this.w + radii[kind] + delay * this.travel,
      y,
      lane: y,
      age: 0,
      speed,
      hp: lives[kind],
      max: lives[kind],
      hit: 0,
      radius: radii[kind],
      shot: kind === 'boss' ? 2.6 : 2.1,
      pattern: 0,
    })
  }
  private formation() {
    const i = this.group++
    const lane = [
      0.5, 0.29, 0.75, 0.55, 0.2, 0.67, 0.39, 0.8, 0.51, 0.19, 0.69, 0.37, 0.65, 0.2, 0.82, 0.52,
    ][i % 16]
    const type =
      this.wave === 0
        ? [
            'scout',
            'scout',
            'scout',
            'gunner',
            'scout',
            'brute',
            'scout',
            'gunner',
            'scout',
            'brute',
            'gunner',
            'scout',
            'scout',
            'brute',
            'scout',
            'gunner',
          ][i % 16]
        : ['gunner', 'scout', 'brute', 'gunner', 'scout', 'gunner', 'brute', 'scout'][i % 8]
    this.spawn(type as FoeKind, lane)
    if (type === 'scout') {
      const n = lane > 0.5 ? -0.115 : 0.115
      this.spawn('scout', lane + n, 108)
      if (i % 3 === 0) this.spawn('scout', lane + 2 * n, 216)
    } else if (this.wave && i % 2 === 0) this.spawn('scout', 1 - lane, 180)
    this.spawnIn = this.wave === 0 ? 1.45 : 1.09
  }
  private effect(p: Point, kind: Effect['kind'], hue: string, text = '') {
    this.effects.push({ x: p.x, y: p.y, kind, age: 0, hue, text })
  }
  private word(p: Point, text: string, hue = '#ffed35') {
    this.effect(p, 'word', hue, text)
  }
  private charge(n: number) {
    const before = this.energy
    this.energy = Math.min(100, before + n * (this.boosted ? 2 : 1))
    if (before < 100 && this.energy === 100) {
      this.effectsCue('pickup')
      this.word({ x: this.x, y: this.y - 52 }, 'NOVA READY!', '#62ffff')
    }
  }
  private hit(f: Foe, n: number) {
    if (f.hp <= 0 || this.phase !== 'flying') return
    f.hp = Math.max(0, f.hp - n)
    f.hit = 0.082
    if (f.kind === 'boss') this.charge(n > 4 ? 3 : 0.8)
    if (f.hp > 0) return
    this.kills++
    this.streak = 2.55
    this.combo++
    this.longest = Math.max(this.longest, this.combo)
    const points = { scout: 100, gunner: 180, brute: 250, boss: 2500 }[f.kind] * this.multiplier
    this.score += points
    this.effect(f, 'boom', '#ff842d')
    this.word({ x: f.x, y: f.y - 20 }, '+' + points)
    this.effectsCue('boom')
    this.shake = Math.max(this.shake, 0.075)
    if (f.kind === 'boss') {
      this.phase = 'victory'
      this.score += this.hp * 300
      this.beam = undefined
    } else {
      this.charge(10)
      if (this.kills % 5 === 0 && this.hp < this.maxHp) this.drops.push({ x: f.x, y: f.y, life: 5 })
    }
  }
  private damage() {
    if (this.shield > 0 || this.rushing || this.phase !== 'flying') return
    this.combo = this.streak = 0
    this.hp--
    this.shield = 1.45
    this.hurt = 0.36
    this.shake = 0.2
    this.effectsCue('damage')
    this.effect(this, 'impact', '#ff416b')
    if (this.hp <= 0) this.phase = 'defeat'
  }
  rush() {
    if (this.cooldown > 0 || this.phase !== 'flying') return
    this.rushing = 0.44
    this.cooldown = this.rushDelay
    this.shield = Math.max(this.shield, 0.68)
    this.effectsCue('rush')
    this.word({ x: this.x + 52, y: this.y - 35 }, 'RUSH!', '#58fbff')
    for (const f of this.foes) {
      if (f.x >= this.x - 45 && f.x < this.w + 12 && Math.abs(f.y - this.y) < f.radius + 54)
        this.hit(f, 11)
    }
    this.shots = this.shots.filter((s) => !s.hostile || Math.abs(s.y - this.y) > 64)
  }
  burst() {
    if (this.energy < 100 || this.phase !== 'flying') return
    this.energy = 0
    this.shield = 1.3
    this.nova = 0.72
    this.shake = 0.22
    this.effectsCue('nova')
    this.effect(this, 'nova', '#92fbff')
    this.beam = undefined
    this.shots = []
    for (const f of this.foes) if (f.kind === 'boss' || f.x < this.w + 45) this.hit(f, 34)
    this.word({ x: this.w * 0.5, y: this.mid - 50 }, 'NOVA!!', '#ffed35')
  }
  upgrade(choice: number) {
    if (this.phase !== 'upgrade' || choice < 0 || choice > 2 || !Number.isInteger(choice)) return
    const id = this.wave * 3 + choice
    if (id === 0) this.split = true
    if (id === 1 || id === 4) this.maxHp += id === 1 ? 2 : 3
    if (id === 2) this.rushDelay = 1.25
    if (id === 3) this.rapid = true
    if (id === 5) {
      this.boosted = true
      this.energy = 100
    }
    this.hp = id === 1 || id === 4 ? this.maxHp : Math.min(this.hp + 2, this.maxHp)
    this.wave++
    this.phase = 'flying'
    this.clock =
      this.group =
      this.cooldown =
      this.rushing =
      this.hurt =
      this.shake =
      this.nova =
      this.fire =
        0
    this.spawnIn = 0.55
    this.effects = []
    this.foes = []
    this.shots = []
    this.drops = []
    this.x = this.w * 0.2
    this.y = this.mid
    this.shield = 0.6
    if (this.wave === 2) this.spawn('boss', 0.5)
  }
  private shoot(f: Foe, angle: number, speed: number) {
    const origin = { x: f.x - (f.kind === 'boss' ? 0 : 35), y: f.y + (f.kind === 'boss' ? 38 : 0) }
    const a = Math.atan2(((this.y - origin.y) * 720) / this.h, (this.x - origin.x) / this.travel) + angle
    this.shots.push({
      ...origin,
      vx: Math.cos(a) * speed * this.travel,
      vy: (Math.sin(a) * speed * this.h) / 720,
      hostile: true,
      power: 1,
    })
  }
  private bossStep(f: Foe, dt: number) {
    const rage = f.hp <= f.max / 2
    f.x = Math.max(this.w * 0.81, f.x - dt * 315 * this.travel)
    f.y = this.mid + Math.sin(f.age * 0.96) * (this.floor - this.top) * 0.295
    if (f.shot <= 0) {
      f.pattern++
      if (f.pattern % 3 === 0) {
        this.beam = { y: this.y, time: 1.42 }
        this.effectsCue('warning')
      } else {
        const count = rage ? 3 : 2
        for (let i = -count; i <= count; i++) this.shoot(f, i * 0.235, rage ? 405 : 348)
      }
      f.shot = f.pattern % 3 === 0 ? 2.32 : rage ? 1.38 : 1.83
    }
    if (this.beam) {
      this.beam.time -= dt
      if (this.beam.time <= 0) this.beam = undefined
      else if (this.beam.time < 0.5 && Math.abs(this.beam.y - this.y) < 40) this.damage()
    }
    if (this.spawnIn <= 0 && f.age > 6) {
      this.spawn('scout', this.group++ % 2 ? 0.76 : 0.24)
      this.spawnIn = rage ? 3.4 : 5
    }
  }
  step(dt: number) {
    if (this.phase !== 'flying') return
    this.clock += dt
    this.total += dt
    for (const key of ['cooldown', 'rushing', 'shield', 'hurt', 'shake', 'nova', 'streak'] as const)
      this[key] = Math.max(0, this[key] - dt)
    if (this.streak === 0) this.combo = 0
    this.effects = this.effects.filter((e) => (e.age += dt) < 0.86)
    const vx = this.w * 0.59,
      vy = this.h * 0.74
    let dx = this.dx,
      dy = this.dy
    if (this.aim) {
      dy = clamp(((this.aim.y - this.y) * 11) / vy, -1.4, 1.4)
      dx = clamp(((this.aim.x - this.x) * 11) / vx, -1.4, 1.4)
    }
    if (!this.rushing) {
      this.x = clamp(
        this.x + dx * vx * dt,
        Math.min(92, this.w * 0.104),
        this.w * (this.wave === 2 ? 0.57 : 0.75),
      )
      this.y = clamp(this.y + dy * vy * dt, this.top, this.floor)
    }
    this.tilt += (clamp(dy, -1, 1) - this.tilt) * Math.min(1, dt * 10)
    this.spawnIn -= dt
    if (this.wave < 2 && this.spawnIn <= 0 && this.clock < this.duration - 2) this.formation()
    this.fire -= dt
    if (this.fire <= 0 && !this.rushing) {
      this.fire = this.rapid ? 0.092 : 0.138
      for (const angle of this.split ? [-0.145, 0, 0.145] : [0]) {
        this.shots.push({
          x: this.x + 52,
          y: this.y - 4,
          vx: 1000 * this.travel,
          vy: angle * this.h * 1.38,
          power: angle ? 0.5 : 1,
          hostile: false,
        })
      }
      this.effectsCue('shoot')
    }
    for (const f of this.foes) {
      f.age += dt
      f.shot -= dt
      f.hit = Math.max(0, f.hit - dt)
      if (f.hp <= 0) continue
      if (f.kind === 'boss') this.bossStep(f, dt)
      else {
        const parked = f.kind === 'gunner' && f.x <= this.w * 0.72 && f.age < 4.65
        f.x -= dt * f.speed * this.travel * (parked ? 0.11 : 1)
        f.y =
          f.lane +
          (Math.sin(f.age * (f.kind === 'brute' ? 1.5 : 2.4)) *
            (f.kind === 'brute' ? 19 : 36) *
            this.h) /
            720
        if (f.kind === 'gunner' && f.shot <= 0 && f.x > this.x + 75) {
          this.shoot(f, 0, 360)
          if (this.wave === 1) this.shoot(f, 0.22, 345)
          f.shot = 1.8
        }
        if (f.kind === 'brute' && f.age > 1.75) f.speed = 450
      }
      if (!this.rushing && near(this, f, f.radius + 18)) this.damage()
    }
    this.shots = this.shots.filter((s) => {
      s.x += s.vx * dt
      s.y += s.vy * dt
      if (s.x < -30 || s.x > this.w + 20 || s.y < 0 || s.y > this.h) return false
      if (s.hostile) {
        if (near(s, this, 28)) {
          this.damage()
          return false
        }
      } else {
        for (const f of this.foes) {
          if (f.hp > 0 && near(s, f, f.radius + 9)) {
            this.effect(s, 'spark', '#9cfcff')
            this.hit(f, s.power)
            return false
          }
        }
      }
      return true
    })
    this.foes = this.foes.filter((f) => f.hp > 0 && f.x > -125)
    if (this.phase !== 'flying') return
    this.drops = this.drops.filter((d) => {
      d.life -= dt
      d.x -= dt * 175 * this.travel
      if (near(d, this, 90)) {
        this.hp = Math.min(this.maxHp, this.hp + 1)
        this.score += 100
        this.effectsCue('pickup')
        this.word(this, '+HP', '#9affb3')
        return false
      }
      return d.life > 0 && d.x > -20
    })
    if (this.wave < 2 && this.clock >= this.duration && this.phase === 'flying') this.phase = 'upgrade'
  }
}
