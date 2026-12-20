type Scene = 'menu' | 'action' | 'boss' | 'pause' | 'end' | 'drive' | 'chase'
type Cue =
  | 'radio'
  | 'bump'
  | 'click'
  | 'start'
  | 'shoot'
  | 'boom'
  | 'damage'
  | 'rush'
  | 'nova'
  | 'pickup'
  | 'level'
  | 'victory'
  | 'defeat'
  | 'warning'

// The first note carries the bass. The others are voicings for the strings and bell.
const score = [
  [40, 59, 64, 67, 71],
  [36, 60, 64, 67, 71],
  [31, 59, 62, 67, 71],
  [38, 57, 62, 66, 69],
  [40, 59, 64, 67, 71],
  [33, 57, 60, 64, 69],
  [36, 55, 60, 64, 67],
  [35, 57, 59, 63, 66],
]

// Eighth notes, zero lets the last note ring.
const melody = [
  [71, 0, 76, 79, 0, 78, 76, 74],
  [76, 0, 0, 72, 0, 71, 67, 0],
  [71, 0, 74, 79, 0, 83, 81, 79],
  [78, 0, 0, 74, 0, 66, 69, 74],
  [79, 0, 78, 76, 0, 71, 0, 67],
  [69, 72, 76, 0, 0, 81, 0, 79],
  [76, 0, 79, 83, 0, 81, 79, 76],
  [78, 0, 0, 75, 0, 71, 75, 78],
]

const bridge = [
  [83, 0, 0, 79, 81, 79, 0, 76],
  [79, 0, 0, 0, 76, 74, 72, 71],
  [74, 0, 0, 71, 79, 0, 0, 81],
  [78, 0, 74, 0, 69, 74, 78, 81],
  [83, 0, 86, 0, 0, 83, 79, 78],
  [81, 0, 0, 76, 79, 0, 0, 81],
  [84, 0, 83, 0, 0, 79, 76, 72],
  [71, 0, 75, 78, 81, 78, 75, 0],
]

// Each bar shares a bass and four-note voicing between the cruise and pursuit
// arrangements. The police chase doubles the arpeggios and tightens the drums.
const streets = [
  [42, 57, 61, 64, 68],
  [38, 57, 61, 64, 66],
  [37, 57, 61, 64, 71],
  [40, 56, 59, 64, 66],
  [42, 57, 61, 64, 68],
  [35, 57, 61, 62, 66],
  [38, 57, 61, 64, 66],
  [37, 56, 59, 65, 68],
]
const tempo = { menu: 96, action: 154, boss: 178, drive: 102, chase: 148 }

const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12)

function setup() {
  const ctx = new AudioContext()
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -11
  limiter.ratio.value = 6
  limiter.knee.value = 9
  limiter.attack.value = 0.003
  limiter.connect(ctx.destination)
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

  // A small bank of band-limited instruments, shared across all voices.
  function timbre(partials: number[]) {
    return ctx.createPeriodicWave(new Float32Array(partials.length + 1), [0, ...partials])
  }
  const bass = timbre([1, 0.56, 0.45, 0.2, 0.14, 0.1])
  const strings = timbre([1, 0.42, 0.25, 0.24, 0.11, 0.08, 0.1, 0.04, 0.05])
  const lead = timbre([1, 0.38, 0.45, 0.04, 0.16, 0.11])
  const bell = timbre([1, 0.38, 0, 0.12, 0, 0, 0.06])
  return { ctx, limiter, noise, bass, strings, lead, bell }
}

function envelope(bus: GainNode, at: number, volume: number, duration: number, attack: number) {
  const output = bus.context.createGain()
  output.gain.setValueAtTime(0, at)
  output.gain.linearRampToValueAtTime(volume, at + attack)
  output.gain.exponentialRampToValueAtTime(0.0001, at + duration)
  output.connect(bus)
  return output
}

function tone(
  bus: GainNode,
  at: number,
  wave: PeriodicWave | OscillatorType,
  frequency: number,
  volume: number,
  duration: number,
  end = frequency,
  attack = 0.006,
) {
  const osc = bus.context.createOscillator()
  if (wave instanceof PeriodicWave) osc.setPeriodicWave(wave)
  else osc.type = wave
  osc.frequency.setValueAtTime(frequency, at)
  if (frequency !== end) osc.frequency.exponentialRampToValueAtTime(end, at + duration * 0.6)
  osc.connect(envelope(bus, at, volume, duration, attack))
  osc.start(at)
  osc.stop(at + duration)
}

// Keep the engine, slipstream and siren continuous across frames and music changes.
function roadSounds({ ctx, limiter, noise }: ReturnType<typeof setup>) {
  const motor = ctx.createOscillator()
  motor.setPeriodicWave(
    ctx.createPeriodicWave(new Float32Array(9), [0, 1, 0.3, 0.83, 0.37, 0.53, 0.12, 0.19, 0.18]),
  )
  const engine = ctx.createGain()
  motor.connect(engine).connect(limiter)
  const air = ctx.createBufferSource()
  air.buffer = noise
  air.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  const wind = ctx.createGain()
  air.connect(filter).connect(wind).connect(limiter)

  const siren = ctx.createOscillator()
  siren.frequency.value = 610
  const sweep = ctx.createOscillator()
  sweep.frequency.value = 0.86
  const depth = ctx.createGain()
  depth.gain.value = 146
  sweep.connect(depth).connect(siren.frequency)
  const warning = ctx.createGain()
  siren.connect(warning).connect(limiter)
  const levels = [engine, wind, warning]
  for (const node of levels) node.gain.value = 0
  const sources = [air, siren, sweep, motor]
  for (const node of sources) node.start()
  return {
    update(speed: number, boost: boolean, threat: number) {
      const t = ctx.currentTime
      const v = Math.min(1, Math.abs(speed) / 45)
      const power = boost ? 1 : 0
      // The shallow pitch dips suggest a gear change without a hard frequency jump.
      motor.frequency.setTargetAtTime(34 + 72 * v + 5 * Math.sin(v * 22) + 15 * power, t, 0.085)
      engine.gain.setTargetAtTime(0.057 * Math.sqrt(v) + 0.022 * power, t, 0.08)
      filter.frequency.setTargetAtTime(420 + 580 * v + 1180 * power, t, 0.135)
      wind.gain.setTargetAtTime(0.045 * v + 0.076 * power, t, 0.11)
      warning.gain.setTargetAtTime(0.022 * Math.min(1, Math.max(0, threat)), t, 0.17)
    },
    stop() {
      const t = ctx.currentTime
      for (const node of levels) node.gain.setTargetAtTime(0, t, 0.012)
      for (const node of sources) node.stop(t + 0.09)
    },
  }
}

export class Soundtrack {
  private audio?: ReturnType<typeof setup>
  private road?: ReturnType<typeof roadSounds>
  private music?: GainNode
  private fx?: GainNode
  private enabled = false
  private scene: Scene = 'menu'
  private track: Scene = 'menu'
  private step = 0
  private next = 0
  private timer?: number
  private cooldown: Partial<Record<Cue, number>> = {}

  constructor() {
    document.addEventListener('visibilitychange', () => this.sync())
  }

  enable(enabled: boolean) {
    if (enabled === this.enabled && this.audio?.ctx.state === 'running') return
    this.enabled = enabled
    if (enabled && !this.audio) {
      try {
        this.audio = setup()
      } catch {
        this.enabled = false
      }
    }
    this.sync()
  }

  setScene(scene: Scene) {
    if (this.scene === scene) return
    if (scene !== 'pause' && this.track !== scene) {
      this.track = scene
      this.step = 0
    }
    this.scene = scene
    this.sync()
  }

  drive(speed: number, boost: boolean, threat: number) {
    this.road?.update(speed, boost, threat)
  }

  private sync() {
    if (!this.audio) return
    const { ctx, limiter } = this.audio
    const silent = !this.enabled || document.hidden
    if (!silent && (this.scene === 'drive' || this.scene === 'chase')) {
      this.road ??= roadSounds(this.audio)
    } else {
      this.road?.stop()
      this.road = undefined
    }
    window.clearInterval(this.timer)
    const previous = this.music
    if (previous) {
      // Let the previous bus fall to silence, avoiding a pop between tracks.
      previous.gain.setTargetAtTime(0, ctx.currentTime, 0.005)
      window.setTimeout(() => previous.disconnect(), 35)
    }
    this.music = undefined
    if (silent) {
      this.fx?.disconnect()
      this.fx = undefined
      this.cooldown = {}
      void ctx.suspend().catch(() => {})
      return
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
    // Two buses keep UI cues and the final fanfare alive when the score stops.
    if (!this.fx) {
      this.fx = ctx.createGain()
      this.fx.connect(limiter)
    }
    if (this.scene === 'pause' || this.scene === 'end') return
    const bus = (this.music = ctx.createGain())
    bus.gain.value = this.scene === 'menu' ? 0.5 : 0.78
    bus.connect(limiter)
    const bpm = tempo[this.scene]
    const interval = 15 / bpm
    this.next = ctx.currentTime + 0.02
    // Schedule against the audio clock, independent of game frame rate.
    const schedule = () => {
      if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.01
      while (this.next < ctx.currentTime + 0.1) {
        this.beat(bus, this.next, this.step++)
        this.next += interval
      }
    }
    schedule()
    this.timer = window.setInterval(schedule, 32)
  }

  private noise(bus: GainNode, at: number, hz: number, level: number, length: number) {
    const source = bus.context.createBufferSource()
    source.buffer = this.audio!.noise
    const filter = bus.context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = 0.7
    source.connect(filter).connect(envelope(bus, at, level, length, 0.003))
    source.start(at)
    source.stop(at + length)
  }

  private streetBeat(bus: GainNode, t: number, index: number, chase: boolean) {
    const { bass, strings, lead, bell } = this.audio!
    const step = index % 16
    const bar = Math.floor(index / 16) % streets.length
    const chord = streets[bar]
    const root = hz(chord[0])
    const answer = Math.floor(index / 128) % 2
    if ((chase && step % 4 === 0) || [0, 7, 10].includes(step))
      tone(bus, t, 'sine', 146, 0.28, 0.3, 44, 0.002)
    if (step % 8 === 4) {
      this.noise(bus, t, 1850, chase ? 0.24 : 0.16, 0.34)
      this.noise(bus, t + 0.025, 2600, 0.085, 0.16)
      tone(bus, t, 'triangle', 224, 0.1, 0.22, 138)
    }
    if (step % 2 === 0 || chase) this.noise(bus, t, 7900, step % 4 === 2 ? 0.054 : 0.019, 0.1)
    if (chase ? step % 2 === 0 : [0, 3, 6, 10, 14].includes(step)) {
      tone(bus, t, bass, root * (step === 6 || step === 14 ? 2 : 1), 0.19, chase ? 0.28 : 0.54)
    }
    if (step === 0 || (chase && step === 10)) {
      for (const n of chord.slice(1)) {
        const f = hz(n)
        tone(bus, t, strings, f, 0.049, chase ? 0.76 : 3.55, f, chase ? 0.02 : 0.18)
      }
    }
    const arp = chase ? [1, 3, 2, 4, 3, 4, 2, 3] : [1, 0, 0, 3, 0, 4, 0, 2]
    const key = arp[(chase ? step : step / 2) % 8]
    if (key) {
      const f = hz(chord[answer ? 5 - key : key] + (chase ? 0 : 12))
      tone(bus, t, chase ? lead : bell, f, 0.064, chase ? 0.24 : 0.91)
      if (!chase) tone(bus, t + 0.44, bell, f, 0.019, 0.82)
    }
    if (bar % 2 === 1 || answer) {
      const note = [4, 0, 0, 2, 3, 0, 1, 0][step / 2]
      if (note) {
        const f = hz(chord[note] + 12)
        tone(bus, t, lead, f, chase ? 0.067 : 0.044, 0.82, f, 0.045)
      }
    }
  }

  private beat(bus: GainNode, t: number, index: number) {
    if (this.scene === 'drive' || this.scene === 'chase')
      return this.streetBeat(bus, t, index, this.scene === 'chase')
    const { bass, strings, lead, bell } = this.audio!
    const bar = Math.floor(index / 16) % 8
    const step = index % 16
    const chord = score[bar]
    const boss = this.scene === 'boss'
    const phrase = Math.floor(index / 128)
    const shift = boss ? 2 : 0
    const root = hz(chord[0] + shift)

    if (this.scene === 'menu') {
      if (step === 0) {
        tone(bus, t, 'sine', root, 0.18, 3.4, root, 0.1)
        for (const n of chord.slice(1, 4)) tone(bus, t, strings, hz(n), 0.06, 3.3, hz(n), 0.36)
      }
      const note = [1, 2, 4, 3, 2, 4, 3, 2][step / 2]
      if (note) tone(bus, t, bell, hz(chord[note] + 12), 0.08, 1.1)
      return
    }

    // Kick, snare, hats and a short tom fill to lead into a new phrase.
    if ([0, 3, 8, 10].includes(step) || (boss && step % 4 === 2)) {
      tone(bus, t, 'sine', 163, 0.34, 0.34, 41, 0.002)
    }
    if (step % 8 === 4) {
      this.noise(bus, t, 1950, 0.29, 0.29)
      tone(bus, t, 'triangle', 223, 0.16, 0.23, 133)
    }
    if (step % 2 === 0 || boss) this.noise(bus, t, 8300, step % 4 === 2 ? 0.083 : 0.045, 0.1)
    if (bar % 4 === 3 && step > 12) tone(bus, t, 'sine', 200 - (step - 12) * 31, 0.25, 0.24, 71)
    if (bar % 4 === 0 && !step) this.noise(bus, t, 6200, 0.1, 0.96)

    if (step % 2 === 0 || step === 15) {
      tone(bus, t, bass, root * (step === 10 || step === 15 ? 2 : 1), 0.21, 0.33)
    }
    if (step === 0 || step === 6 || step === 12) {
      for (const n of chord.slice(1)) {
        const f = hz(n + shift)
        tone(bus, t, strings, f, 0.054, step === 0 ? 1.4 : 0.58, f, step === 0 ? 0.08 : 0.018)
      }
    }

    const line = (phrase % 2 === (boss ? 0 : 1) ? bridge : melody)[bar]
    const note = line[step / 2]
    if (note) {
      const f = hz(note + shift)
      const duration = line[step / 2 + 1] ? 0.38 : 0.9
      tone(bus, t, lead, f, 0.095, duration, f, 0.016)
      if (phrase % 3 === 1 || boss) tone(bus, t, strings, f * 0.501, 0.072, duration)
    }
    if ((phrase >= 2 || boss) && step % 4 === 3) {
      tone(bus, t, bell, hz(chord[1 + (step >> 2)] + 12 + shift), 0.075, 0.33)
    }
  }

  play(cue: Cue) {
    if (!this.fx || !this.audio) return
    const bus = this.fx
    const t = bus.context.currentTime
    if ((this.cooldown[cue] ?? 0) > t) return
    this.cooldown[cue] = t + (cue === 'shoot' ? 0.12 : cue === 'warning' ? 0.4 : 0.065)
    const chime = (notes: number[], gap: number) => {
      notes.forEach((n, i) => tone(bus, t + gap * i, this.audio!.bell, hz(n), 0.15, 0.66))
    }
    switch (cue) {
      case 'radio':
        this.noise(bus, t, 3300, 0.098, 0.145)
        tone(bus, t, 'sine', 740, 0.087, 0.12)
        tone(bus, t + 0.076, 'sine', 988, 0.082, 0.2)
        break
      case 'bump':
        this.cooldown.bump = t + 0.23
        this.noise(bus, t, 320, 0.47, 0.36)
        this.noise(bus, t + 0.019, 2600, 0.15, 0.16)
        tone(bus, t, 'triangle', 134, 0.22, 0.32, 43, 0.003)
        break
      case 'click':
        tone(bus, t, 'sine', 630, 0.09, 0.095, 1040)
        break
      case 'start':
        chime([52, 59, 64, 71, 76], 0.052)
        break
      case 'pickup':
        chime([83, 88], 0.047)
        break
      case 'level':
        chime([64, 67, 71, 76, 79, 83], 0.073)
        break
      case 'shoot':
        tone(bus, t, 'sine', 690, 0.044, 0.078, 157, 0.003)
        break
      case 'boom':
        this.noise(bus, t, 560, 0.46, 0.45)
        tone(bus, t, 'triangle', 120, 0.24, 0.43, 35)
        break
      case 'damage':
        this.noise(bus, t, 1250, 0.32, 0.27)
        tone(bus, t, 'sawtooth', 235, 0.13, 0.36, 36)
        break
      case 'rush':
        this.noise(bus, t, 3000, 0.19, 0.44)
        tone(bus, t, 'triangle', 156, 0.16, 0.41, 1420, 0.071)
        break
      case 'nova':
        this.noise(bus, t, 1200, 0.29, 0.94)
        tone(bus, t, 'sine', 280, 0.35, 1.08, 35)
        chime([76, 83, 88, 95], 0.047)
        break
      case 'warning':
        for (const delay of [0, 0.2]) tone(bus, t + delay, 'square', 347, 0.065, 0.21, 466)
        break
      case 'victory':
        chime([67, 71, 74, 79, 83, 86, 91], 0.115)
        for (const n of [43, 55, 59, 62, 67]) tone(bus, t + 0.69, this.audio.strings, hz(n), 0.095, 2.9)
        break
      case 'defeat':
        chime([72, 71, 67, 63, 52], 0.165)
        tone(bus, t, this.audio.bass, 123, 0.13, 1.9, 41)
        break
    }
  }
}
