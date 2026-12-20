import { Battle, clamp, districts } from './battle'
import { drawHero } from './hero'
import { drawFoe } from './foes'

const TAU = Math.PI * 2
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
type Ctx = CanvasRenderingContext2D
const ink = '#080c24'
function disk(c: Ctx, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
function label(c: Ctx, text: string, x: number, y: number, size: number, tint: string) {
  c.font = size + 'px Bangers, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.strokeStyle = ink
  c.lineWidth = size * 0.15
  c.lineJoin = 'round'
  c.strokeText(text, x, y + 3)
  c.strokeText(text, x, y)
  c.fillStyle = tint
  c.fillText(text, x, y)
}

// Draw the foreground rooftops once. The layers move independently of the distant skyline.
function rooftops(near: boolean) {
  const strip = document.createElement('canvas')
  strip.width = 1920
  strip.height = 260
  const c = strip.getContext('2d')!
  let seed = near ? 7 : 25
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let x = 0; x < 1920;) {
    const w = 50 + Math.floor(rand() * 103)
    const h = 28 + rand() * (near ? 130 : 182),
      y = 260 - h
    c.fillStyle = near ? '#090c24' : '#22204c'
    c.fillRect(x, y, w, h)
    c.fillRect(x + 20, y - 10, 23, 10)
    if (rand() > 0.53) {
      c.fillRect(x + 18, y - 47, 3, 47)
      disk(c, x + 19, y - 47, 2, '#ff526d')
    }
    c.fillStyle = near ? '#181838' : '#363265'
    c.fillRect(x + w * 0.74, y, w * 0.26, h)
    c.fillStyle = near ? '#594392' : '#df7396'
    c.fillRect(x, y, w, 2)
    for (let j = y + 12; j < 260; j += 11) {
      for (let k = x + 5; k < x + w - 6; k += 11) {
        if (rand() > 0.36) continue
        c.fillStyle = rand() < 0.25 ? '#ffb396' : near ? '#38488d' : '#6084d8'
        c.fillRect(k, j, 6, 3)
      }
    }
    x += w + Math.floor(rand() * 45)
  }
  return strip
}
const city = new Image()
city.src = './art/skyline.webp'
const layers = [rooftops(false), rooftops(true)]
function sky(c: Ctx, g: Battle, t: number) {
  const { w, h } = g
  c.fillStyle = '#252670'
  c.fillRect(-12, -12, w + 24, h + 24)
  if (city.naturalWidth) {
    const scale = Math.max((w + 40) / city.naturalWidth, (h + 36) / city.naturalHeight)
    const width = city.naturalWidth * scale,
      height = city.naturalHeight * scale
    const pan = (width - w) * (0.52 + Math.sin(t * 0.11) * 0.11)
    c.drawImage(city, -pan, -(height - h) * 0.59, width, height)
  }
  if (g.wave > 0) {
    c.fillStyle = g.wave === 1 ? '#23185d66' : '#23052b99'
    c.fillRect(-10, -10, w + 20, h + 20)
  }
  for (const [i, img] of layers.entries()) {
    const s = clamp(h / 720, 0.8, 1.7)
    const period = img.width * s
    for (let x = (-(t * (i ? 245 : 93) + 60) % period) - 8; x < w + 14; x += period)
      c.drawImage(img, x, h - (img.height - (i ? 22 : 0)) * s + 10, period, img.height * s)
  }
  const edge = c.createLinearGradient(0, 0, 0, h)
  edge.addColorStop(0, '#02041ee6')
  edge.addColorStop(0.18, '#10072905')
  edge.addColorStop(0.75, '#10072900')
  edge.addColorStop(1, '#050417e0')
  c.fillStyle = edge
  c.fillRect(-10, -10, w + 20, h + 20)
  if (reduced.matches) return
  for (let j = 0; j < 37; j++) {
    const x = w + 140 - ((t * (280 + j * 12) + j * 229) % (w + 265))
    const y = (j * 157) % h
    c.fillStyle = j % 3 ? '#9cfbff65' : '#ffdd6edb'
    c.fillRect(x, y, (g.rushing ? 150 : j % 2 ? 4 : 28) + (j % 5) * 3, j % 3 ? 1.5 : 2.4)
  }
}
function arc(c: Ctx, x: number, y: number, length: number, t: number, width: number) {
  c.beginPath()
  c.moveTo(x, y)
  for (let i = 1; i <= 16; i++) {
    const d = i === 16 ? 0 : Math.sin(i * 74 + Math.floor(t * 25) * i) * width
    c.lineTo(x + (i * length) / 16, y + d)
  }
  c.strokeStyle = '#00cfff88'
  c.lineWidth = 11
  c.stroke()
  c.strokeStyle = '#e4ffff'
  c.lineWidth = 3
  c.stroke()
}
function blast(c: Ctx, hue: string, progress: number, radius: number) {
  const r = radius * (1 - (1 - progress) ** 3)
  c.rotate(progress * 0.5)
  for (const [n, color] of [ink, hue, '#fff266', '#fff'].entries()) {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i < 28; i++) {
      const a = (i * TAU) / 28
      const length = r * (i % 2 ? 0.4 : 0.78 + Math.sin(i * 174) * 0.24) * (1 - n * 0.21)
      c.lineTo(Math.cos(a) * length, Math.sin(a) * length)
    }
    c.closePath()
    c.fill()
  }
}
function drawEffects(c: Ctx, g: Battle) {
  for (const e of g.effects) {
    const p = e.age / (e.kind === 'word' ? 0.85 : e.kind === 'spark' ? 0.14 : 0.5)
    if (p >= 1) continue
    c.save()
    c.globalAlpha = clamp(1.5 - p * 1.55, 0, 1)
    c.translate(e.x, e.y)
    if (e.kind === 'word') {
      c.rotate(-0.1)
      label(c, e.text, 0, -18 - p * 48, e.text === 'NOVA!!' ? 70 : e.text[0] === '+' ? 30 : 39, e.hue)
    } else if (e.kind === 'nova') {
      c.beginPath()
      c.arc(0, 0, p * g.w * 1.3, 0, TAU)
      c.strokeStyle = '#3adeffb0'
      c.lineWidth = 100
      c.stroke()
      c.strokeStyle = 'white'
      c.lineWidth = 9
      c.stroke()
    } else {
      blast(c, e.hue, p, e.kind === 'boom' ? 95 : e.kind === 'impact' ? 56 : 28)
    }
    c.restore()
  }
}

export class Renderer {
  private c: Ctx
  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d', { alpha: false })!
  }
  resize(g: Battle) {
    const dpr = Math.min(devicePixelRatio, 2)
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    if (!w || !h) return
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    const unit = Math.min(w / 775, h / 720)
    g.resize(w / unit, h / unit)
  }
  paint(g: Battle) {
    const c = this.c
    const { w, h, total: t } = g
    c.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0)
    c.save()
    if (!reduced.matches && g.shake)
      c.translate(Math.sin(t * 197) * g.shake * 33, Math.sin(t * 273) * g.shake * 26)
    sky(c, g, reduced.matches ? 0 : t)
    if (g.nova > 0) {
      c.fillStyle = 'rgba(14, 44, 87,' + g.nova + ')'
      c.fillRect(0, 0, w, h)
      for (const f of g.foes) arc(c, g.x, g.y, f.x - g.x, t, 23)
    }
    if (g.beam) {
      const { time, y } = g.beam
      c.save()
      if (time > 0.5) {
        c.fillStyle = '#ff2d5f42'
        c.fillRect(0, y - 40, w, 80)
        c.setLineDash([22, 12])
        c.strokeStyle = '#ff245c'
        c.lineWidth = 4
        c.strokeRect(-5, y - 40, w + 12, 80)
        label(c, 'DODGE!', w * 0.54, y, 38, '#fff434')
      } else {
        for (const [r, color] of [
          [48, '#ff0a62aa'],
          [33, '#ff286f'],
          [23, '#ff8b51'],
          [15, '#fffce3'],
        ] as const) {
          c.fillStyle = color
          c.fillRect(-8, y - r, w + 16, r * 2)
        }
      }
      c.restore()
    }
    for (const d of g.drops) {
      c.save()
      c.translate(d.x, d.y)
      disk(c, 0, 0, 24 + Math.sin(t * 6) * 2, '#39ffdb47')
      disk(c, 0, 0, 20, ink)
      disk(c, 0, 0, 17, '#00c489')
      c.fillStyle = 'white'
      c.fillRect(-11, -4, 22, 8)
      c.fillRect(-4, -11, 8, 22)
      c.restore()
    }
    for (const f of g.foes) {
      c.save()
      c.translate(f.x, f.y)
      const boss = f.kind === 'boss'
      const charge =
        f.kind === 'scout' ? 0 : clamp(1 - (f.kind === 'brute' ? 1.75 - f.age : f.shot) / 0.68, 0, 1)
      drawFoe(c, f.kind, t + f.age * 0.11, charge, f.hit > 0, boss && f.hp <= f.max / 2)
      if (!boss && f.hp < f.max && f.max > 2) {
        c.fillStyle = ink
        c.fillRect(-24, -f.radius - 14, 48, 8)
        c.fillStyle = '#ff4568'
        c.fillRect(-22, -f.radius - 12, (44 * f.hp) / f.max, 4)
      }
      c.restore()
    }
    for (const s of g.shots) {
      c.save()
      c.translate(s.x, s.y)
      c.rotate(Math.atan2(s.vy, s.vx))
      if (s.hostile) {
        c.fillStyle = '#ff166494'
        c.beginPath()
        c.moveTo(-56, 0)
        c.lineTo(0, -10)
        c.lineTo(0, 10)
        c.fill()
        disk(c, 0, 0, 15, '#510634')
        disk(c, 0, 0, 12, '#ff1959')
        disk(c, 0, 0, 8, '#ff992d')
        disk(c, 0, 0, 5, 'white')
      } else {
        c.fillStyle = '#0d3c88'
        c.beginPath()
        c.moveTo(-55, 0)
        c.lineTo(-1, -7)
        c.lineTo(11, 0)
        c.lineTo(-1, 7)
        c.fill()
        c.fillStyle = '#25f6ff'
        c.fillRect(-28, -4, 33, 8)
        c.fillStyle = '#fff'
        c.fillRect(-20, -2, 27, 4)
        disk(c, 4, 0, 4, '#efffff')
      }
      c.restore()
    }
    if (g.rushing) {
      c.fillStyle = '#69fcff44'
      c.fillRect(g.x - 25, g.y - 35, w - g.x, 70)
      arc(c, g.x - 25, g.y, w - g.x, t, 32)
      arc(c, g.x, g.y, w - g.x, t + 2, 17)
    }
    c.save()
    c.translate(g.rushX, g.y)
    if (g.shield > 0 && !g.rushing) {
      disk(c, 0, 0, 58, '#2ffff832')
      c.strokeStyle = '#8fffffe0'
      c.lineWidth = 3
      c.stroke()
    }
    drawHero(c, t, g.tilt, g.rushing > 0, g.energy >= 100)
    c.restore()
    drawEffects(c, g)
    if (g.combo >= 2) {
      c.save()
      c.translate(w * 0.13, g.top + 36)
      c.rotate(-0.09)
      label(c, g.combo + ' HIT', 0, 0, 40, '#ffe329')
      label(c, '×' + g.multiplier, 0, 33, 26, '#fff')
      c.restore()
    }
    if (g.clock < 1.85) {
      c.save()
      c.globalAlpha = Math.min(1, (1.85 - g.clock) * 3)
      c.translate(w * 0.5, g.mid - 0.11 * h)
      c.rotate(-0.058)
      label(c, g.wave === 2 ? 'BOSS INCOMING' : 'WAVE 0' + (g.wave + 1), 0, -43, 36, '#ffe428')
      label(c, districts[g.wave], 0, 14, 71, '#fff')
      c.restore()
    }
    if (g.hurt > 0 && !reduced.matches) {
      const edge = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w / 2, h / 2))
      edge.addColorStop(0.5, '#ff003300')
      edge.addColorStop(1, '#ff125c')
      c.fillStyle = edge
      c.globalAlpha = g.hurt * 1.9
      c.fillRect(-10, -10, w + 20, h + 20)
    }
    c.restore()
  }
}
