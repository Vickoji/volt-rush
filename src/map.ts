export type Point = { x: number; z: number }
type MapData = {
  player: Point & { yaw: number }
  car?: Point
  patrols: Point[]
  target?: Point
  path: Point[]
  full: boolean
  courier: boolean
}

type Pen = CanvasRenderingContext2D
const fullSpan = 740
const ink = '#071120'
const gold = '#ffce52'
const cyan = '#54f3ff'
const tau = Math.PI * 2

// The full map has a fixed north-up projection. Snap taps to the closer
// avenue so even the middle of a tower block yields a driveable destination.
export function mapPoint(u: number, v: number): Point {
  const world = (n: number) => Math.max(0, Math.min(600, 300 + (n - 0.5) * fullSpan))
  const x = world(u)
  const z = world(v)
  const sx = Math.round(x / 100) * 100
  const sz = Math.round(z / 100) * 100
  return Math.abs(x - sx) <= Math.abs(z - sz) ? { x: sx, z } : { x, z: sz }
}

function dot(c: Pen, x: number, z: number, radius: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, z, radius, 0, tau)
  c.fill()
}

function box(c: Pen, x: number, z: number, w: number, h: number, color: string, radius = 0) {
  c.fillStyle = color
  if (!radius) c.fillRect(x, z, w, h)
  else {
    c.beginPath()
    c.roundRect(x, z, w, h, radius)
    c.fill()
  }
}

// Rasterize the streets and building footprints once. The radar only needs
// one rotated image per update, even when the player crosses an intersection.
let atlas: HTMLCanvasElement | undefined
function streets() {
  if (atlas) return atlas
  atlas = document.createElement('canvas')
  atlas.width = atlas.height = fullSpan * 2
  const c = atlas.getContext('2d')!
  c.scale(2, 2)
  c.translate(70, 70)
  for (const offset of [42, 29, 20, 15]) {
    const edge = offset + 14
    box(c, -edge, -edge, 600 + 2 * edge, 600 + 2 * edge, '#168bac1c', offset)
  }
  // Port Vale's jetties and the ferris wheel on the west pier.
  for (const z of [46, 70, 92, 212, 408, 428, 536]) {
    box(c, -45, z, 32, 7, '#28506a')
  }
  box(c, -59, 272, 46, 89, '#293951', 4)
  for (let j = 0; j < 16; j++) dot(c, -51, 279 + j * 5, 1.55, '#a083c2')
  box(c, -15, -15, 630, 630, '#70bed1', 8)
  box(c, -14, -14, 628, 628, '#222b42', 7)
  for (let i = 0; i < 7; i++) {
    const main = i === 2 || i === 4
    const tint = main ? '#52647d' : '#44536c'
    box(c, i * 100 - 12, -12, 24, 624, tint, 4)
    box(c, -12, i * 100 - 12, 624, 24, tint, 4)
  }
  for (let i = 0; i < 7; i++) {
    const main = i === 2 || i === 4
    const tint = main ? '#94a1ae' : '#66738a'
    for (let j = 0; j < 6; j++) {
      const k = j * 100 + 16
      box(c, i * 100 - 0.72, k, 1.44, 68, tint)
      box(c, k, i * 100 - 0.72, 68, 1.44, tint)
      // Slim late-night pedestrian crossings either side of each junction.
      for (const end of [k, k + 66]) {
        for (let s = -9; s < 10; s += 3) {
          box(c, i * 100 + s, end, 1.4, 2.4, '#94b2cd70')
          box(c, end, i * 100 + s, 2.4, 1.4, '#94b2cd70')
        }
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      c.save()
      c.translate(i * 100 + 50, j * 100 + 50)
      c.rotate((((i + 3 * j) % 4) * tau) / 4)
      const docks = i < 2
      const garden = i >= 4
      const facade = garden ? '#204045' : docks ? '#23384e' : j < 3 ? '#393052' : '#2b3550'
      box(c, -38, -38, 76, 76, '#111b30', 5)
      box(c, -35.5, -35.5, 71, 71, garden ? '#143235' : '#182139', 4)
      if (docks) {
        for (let n = 0; n < 3; n++) {
          box(c, -30, -30 + n * 22, n === 1 ? 46 : 60, 16, facade, 2)
          box(c, -29, -30 + n * 22, n === 1 ? 44 : 58, 1, '#416077')
        }
      } else {
        const split = 16 + ((j * 7 + i * 13) % 27)
        box(c, -31, -31, split, 33, facade, 2)
        box(c, split - 27, -31, 58 - split, 33, facade, 2)
        box(c, -31, 6, 36, 25, facade, 2)
        box(c, -28, 10, 28, 6, '#ffffff0d', 1)
        if (garden || (i + j) % 3 === 1) {
          box(c, 9, 6, 22, 25, '#1c554d', 2)
          for (const x of [15, 24]) for (const z of [14, 23]) dot(c, x, z, 3, '#2c7765')
        } else box(c, 9, 6, 22, 25, facade, 2)
      }
      c.restore()
    }
  }
  return atlas
}

function labels(c: Pen, data: MapData) {
  c.font = '800 25px Barlow, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineWidth = 6
  c.strokeStyle = ink
  c.fillStyle = '#dce8ff'
  const markers = [data.player, data.car, data.target, ...data.patrols]
  function district(name: string, x: number, z: number) {
    // Leave the avenue clear when the GPS uses it.
    const onRoute = data.path.some((p, i) => {
      const prev = i ? data.path[i - 1] : data.player
      return Math.abs(p.x - x) < 16 && Math.abs(prev.x - x) < 16 && (p.z - z) * (prev.z - z) <= 0
    })
    const occupied = markers.some((p) => p && Math.abs(p.x - x) < 30 && Math.abs(p.z - z) < 38)
    const lines = onRoute || occupied ? name.split(' ') : [name]
    for (const [i, line] of lines.entries()) {
      const cx = lines.length === 2 ? x - 50 + 100 * i : onRoute || occupied ? x + 50 : x
      const width = onRoute || occupied ? 68 : 170
      c.strokeText(line, cx, z, width)
      c.fillText(line, cx, z, width)
    }
  }
  district('PORT VALE', 100, 250)
  district('NEON HEIGHTS', 300, 150)
  district('MIDTOWN', 300, 450)
  district('SAKURA PARK', 500, 350)
}

function compass(c: Pen, heading: number, flip: boolean) {
  c.save()
  c.translate(flip ? 18 : 238, 18)
  dot(c, 0, 0, 15, '#051122ed')
  c.rotate(heading)
  c.beginPath()
  c.moveTo(-4, -9)
  c.lineTo(0, -16)
  c.lineTo(4, -9)
  c.fillStyle = cyan
  c.fill()
  c.rotate(-heading)
  c.fillStyle = 'white'
  c.font = 'bold 15px sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText('N', 0, 1)
  c.restore()
}

export function drawMap(canvas: HTMLCanvasElement, data: MapData): void {
  const c = canvas.getContext('2d')!
  const { player, full, target, car, courier } = data
  const heading = full ? 0 : -player.yaw
  const focus = full ? { x: 300, z: 300 } : player
  const scale = 256 / (full ? fullSpan : 270)
  const middle = full ? 128 : 154
  c.save()
  c.setTransform(canvas.width / 256, 0, 0, canvas.height / 256, 0, 0)
  c.lineJoin = c.lineCap = 'round'
  box(c, 0, 0, 256, 256, '#082136')
  c.save()
  c.translate(128, middle)
  c.rotate(heading)
  c.scale(scale, scale)
  c.translate(-focus.x, -focus.z)
  c.drawImage(streets(), -70, -70, fullSpan, fullSpan)
  if (full) labels(c, data)
  if (data.path.length) {
    c.beginPath()
    c.moveTo(player.x, player.z)
    for (const p of data.path) c.lineTo(p.x, p.z)
    c.strokeStyle = ink
    c.lineWidth = (full ? 5 : 9) / scale
    c.stroke()
    c.strokeStyle = gold
    c.lineWidth = (full ? 2.7 : 5.5) / scale
    c.stroke()
  }
  c.restore()

  // Markers stay upright and keep a constant size as the streets turn below.
  const cos = Math.cos(heading) * scale
  const sin = Math.sin(heading) * scale
  const project = (p: Point) => {
    const x = p.x - focus.x
    const z = p.z - focus.z
    return [128 + cos * x - sin * z, middle + sin * x + cos * z]
  }
  const [px, py] = project(player)
  const unit = full ? 0.56 : 1
  let flip = false
  for (const p of data.patrols) {
    const [x, y] = project(p)
    dot(c, x, y, 12 * unit, '#ff426435')
    dot(c, x, y, 8 * unit, ink)
    dot(c, x, y, 6 * unit, '#369cff')
    c.fillStyle = '#ff425c'
    c.beginPath()
    c.arc(x, y, 6 * unit, tau / 4, (3 * tau) / 4)
    c.fill()
  }
  const goalIsCar = car && target && !courier && Math.hypot(car.x - target.x, car.z - target.z) < 4
  if (car) {
    let [x, y] = project(car)
    const d = Math.hypot(x - px, y - py)
    if (d < 31 * unit) {
      // Keep the parked-car icon legible when the driver stands by the door.
      x = px + (d ? (x - px) / d : 1) * 31 * unit
      y = py + (d ? (y - py) / d : 0) * 31 * unit
    }
    c.save()
    c.translate(x, y)
    c.scale(unit, unit)
    if (goalIsCar) dot(c, 0, 0, 16, gold)
    dot(c, 0, 0, 13, ink)
    dot(c, 0, 0, 11, cyan)
    box(c, -6, -6, 12, 10, ink, 2)
    box(c, -8, -1, 16, 6, ink, 1)
    box(c, -4.5, -4.4, 9, 3, cyan, 1)
    for (const side of [-1, 1]) {
      dot(c, side * 5, 2, 1.4, cyan)
      box(c, side * 5 - 1.4, 4, 3, 2, ink)
    }
    c.restore()
  }
  if (target && !goalIsCar) {
    const [x, y] = project(target)
    // Dock distant goals on the edge in their true direction.
    const k = full
      ? 1
      : Math.min(1, 112 / Math.abs(x - px), (y < py ? py - 16 : 240 - py) / Math.abs(y - py))
    const gx = px + k * (x - px),
      gy = py + k * (y - py)
    flip = !full && gx > 209 && gy < 47
    c.save()
    c.translate(gx, gy)
    c.scale(unit, unit)
    const color = courier ? '#ff655e' : gold
    dot(c, 0, 0, 17, color + '40')
    c.rotate(tau / 8)
    box(c, -10, -10, 20, 20, ink, 3)
    box(c, -8, -8, 16, 16, color, 2)
    box(c, -3, -3, 6, 6, ink, 1)
    c.restore()
  }
  c.save()
  c.translate(px, py)
  c.scale(unit, unit)
  c.rotate(player.yaw + heading)
  dot(c, 0, 0, 18, '#16f8ff38')
  dot(c, 0, 0, 14, '#42faff6b')
  c.beginPath()
  c.moveTo(0, -15)
  c.lineTo(11, 11)
  c.lineTo(0, 6)
  c.lineTo(-11, 11)
  c.closePath()
  c.lineWidth = 5
  c.strokeStyle = ink
  c.stroke()
  c.fillStyle = 'white'
  c.fill()
  c.restore()
  if (full) {
    c.translate(128, 0)
    c.scale(0.5, 0.5)
  }
  compass(c, heading, flip)
  c.restore()
}
