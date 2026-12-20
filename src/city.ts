import * as T from 'three'

// All distances are in metres. One repeat of the asphalt texture spans a city block.
type Canvas = CanvasRenderingContext2D
type Tile = [number, number, number, number]
type Rng = () => number
const size = 2048
const pi = Math.PI
const cardinal = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const
const neon = [0x67faff, 0xff4888, 0xffc457, 0xa484ff, 0x63ffd7, 0xfe6dd5]
const ink = 0x202139
const solid: Tile = [64, 1984, 0, 0]

function paint(w: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = w
  return canvas.getContext('2d')!
}

function texture(c: Canvas) {
  const tx = new T.CanvasTexture(c.canvas)
  tx.colorSpace = T.SRGBColorSpace
  tx.anisotropy = 4
  return tx
}

function asphalt(random: Rng) {
  const n = 1536,
    c = paint(n)
  const g = c.createImageData(n, n)
  const data = g.data
  // Grain and long scuffs prevent a perfectly smooth-looking road.
  for (let y = 0, k = 0; y < n; y++) {
    const line = random() * 2
    for (let x = 0; x < n; x++, k += 4) {
      const a = (random() - 0.5) * 13 + line
      data[k] = 54 + a
      data[k + 1] = 54 + a
      data[k + 2] = 84 + a
      data[k + 3] = 255
    }
  }
  c.putImageData(g, 0, 0)
  c.translate(n / 2, n / 2)
  c.scale(n / 100, n / 100)
  const rect = (x: number, y: number, w: number, h: number, col: string) => {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  for (let side = 0; side < 4; side++) {
    c.rotate(pi / 2)
    rect(-50, 12, 38, 38, '#8b83a3')
    rect(-50, 12, 38, 0.25, '#d8bfd1')
    rect(-12.25, 12, 0.25, 38, '#d8bfd1')
    for (let i = 12; i < 50; i += 2) {
      rect(-50, i, 38, 0.06, '#655f86')
      rect(-i, 12, 0.06, 38, '#655f86')
    }
    for (const s of [-1, 1]) {
      const dark = c.createLinearGradient(8 * s, 0, 12 * s, 0)
      dark.addColorStop(0, '#13153200')
      dark.addColorStop(1, '#10112caa')
      c.fillStyle = dark
      c.fillRect(8 * s, 12, 4 * s, 38)
      rect(11.15 * s, 12, 0.14 * s, 38, '#b4b6d2')
      rect(0.14 * s, 16.4, 0.14 * s, 33.6, '#ffc154')
      for (let i = 21; i < 50; i += 8) rect(s * 5.45, i, 0.2, 4, '#e6e6f7')
      rect(s * 2.6, 16.5, 0.2, 33.5, '#12142a26')
      rect(s * 4, 16.5, 0.2, 33.5, '#12142a21')
    }
    for (let i = -10; i < 11; i += 1.12) rect(i, 12, 0.57, 3.6, '#c6c2d9')
    rect(0.5, 16.35, 10.5, 0.36, '#ece3f1')
    for (const x of [2.8, 8.2]) {
      rect(x - 0.18, 23, 0.36, 3.6, '#d9d8ec')
      c.beginPath()
      c.moveTo(x, 20.8)
      c.lineTo(x - 1, 23.7)
      c.lineTo(x + 1, 23.7)
      c.fill()
    }
    // Curb drains and reflected light from shop signs.
    for (let i = 18; i < 50; i += 18) {
      rect(-11.9, i, 0.55, 1.25, '#22233d')
      for (let j = 0; j < 1.25; j += 0.21) rect(-11.9, i + j, 0.55, 0.09, '#525677')
    }
    for (const s of [-1, 1]) {
      const grad = c.createRadialGradient(s * 15, 33, 0, s * 15, 33, 11)
      grad.addColorStop(0, s === 1 ? '#ff488644' : '#50ccee42')
      grad.addColorStop(1, '#b498ff00')
      c.fillStyle = grad
      c.fillRect(s * 3, 22, s * 14, 22)
    }
  }
  // Directional building shadows across the carriageway and contact
  // shadows near the kerb are baked once, including the street furniture.
  for (let face = 0; face < 4; face++) {
    c.rotate(pi / 2)
    const offset = [4, 13, 16, 16][face]
    c.fillStyle = '#16102866'
    c.beginPath()
    c.moveTo(offset, 23)
    c.lineTo(16, 12)
    c.lineTo(16, 50)
    c.lineTo(offset, 50)
    c.fill()
    c.beginPath()
    c.moveTo(offset, -50)
    c.lineTo(16, -50)
    c.lineTo(16, -12)
    c.lineTo(offset, -6)
    c.fill()
    for (const y of [-50, -26, -13.45, 13.45, 26, 50]) {
      c.fillStyle = '#18132b5b'
      c.beginPath()
      c.ellipse(13.3, y, 0.9, 1.3, 0, 0, pi * 2)
      c.fill()
      const dir = [-1, -0.4, 1, 0.4][face]
      const side = [-0.4, 1, 0.4, -1][face]
      c.beginPath()
      c.moveTo(13.35, y)
      c.lineTo(13.35 + dir * 4, y + side * 4)
      c.lineWidth = 0.22
      c.strokeStyle = '#18132b6e'
      c.stroke()
      if (Math.abs(y) === 26) {
        c.fillStyle = '#18142f5e'
        for (let k = 0; k < 5; k++) {
          const a = k * pi * 0.4
          c.beginPath()
          c.ellipse(
            13.35 + dir * 4 + 1.2 * Math.sin(a),
            y + side * 4 + Math.cos(a),
            1.48,
            1.25,
            0.7,
            0,
            pi * 2,
          )
          c.fill()
        }
      }
    }
  }
  const tx = texture(c)
  tx.wrapS = tx.wrapT = T.RepeatWrapping
  tx.repeat.set(6.32, 6.32)
  tx.offset.set(0.34, 0.34)
  return new T.MeshBasicMaterial({ map: tx })
}

const ads = [
  ['RUSH  //  GARAGE', 'EV • PERFORMANCE', '#ffd933', '#171329'],
  ['NEON WAVE', 'FM  88.4', '#4bfff6', '#131933'],
  ['K A I R O', 'BAY HOTEL', '#ffe1b6', '#641b59'],
  ['NORI', 'NOODLE CLUB', '#fb315d', '#ffefe7'],
  ['CIRCUIT', 'LIVE  •  22:00', '#4a2a9c', '#63faff'],
  ['LINE  09', 'BAY EXPRESS', '#18529f', '#fbfaf6'],
  ['PACIFIC', 'FREIGHT CO.', '#e95927', '#fff2dd'],
  ['DOCKS', 'KAIRO   •   07', '#122a55', '#ffcb55'],
  ['PISTON', 'CUSTOMS', '#343356', '#ffa896'],
  ['LOTUS', 'TEA HOUSE', '#fa6fba', '#201434'],
  ['ARCADE', 'PLAY ALL NIGHT', '#d33464', '#fff071'],
  ['MIRAGE', 'SKY LOUNGE', '#2c1a57', '#ff95df'],
]
const landmarks = ['VALE POWER', 'FERRY TERMINAL', 'KAIRO TV', 'MIDTOWN RELAY']
const advertising = (n: number): Tile =>
  n >= 12
    ? [644 + (n - 12) * 352, 1924, 344, 120]
    : [(n % 4) * 512 + 3, 1024 + Math.floor(n / 4) * 128 + 3, 506, 122]
const facade = (n: number): Tile => [(n % 4) * 512 + 6, Math.floor(n / 4) * 512 + 6, 500, 500]
const display = (n: number): Tile => [n * 512 + 3, 1411, 506, 122]
const strip = (n: number): Tile => [n * 128 + 5, 1541, 118, 374]

function atlas(random: Rng) {
  const c = paint(size)
  c.fillStyle = '#272140'
  c.fillRect(0, 0, size, size)
  c.fillStyle = 'white'
  c.fillRect(0, 1920, 128, 128)
  const pane = ['#8eabf8', '#bc96ff', '#ffb0bc', '#758aca', '#4c93bc', '#ff9578', '#525a94', '#ccb5c9']
  for (let j = 0; j < 8; j++) {
    c.save()
    c.translate((j % 4) * 512, Math.floor(j / 4) * 512)
    const grad = c.createLinearGradient(60, 0, 330, 512)
    grad.addColorStop(0, pane[j])
    grad.addColorStop(0.5, '#423c73')
    grad.addColorStop(1, '#272749')
    c.fillStyle = grad
    c.fillRect(0, 0, 512, 512)
    const step = j % 2 ? 32 : 64
    for (let y = 0; y < 512; y += 64) {
      c.fillStyle = '#14193193'
      c.fillRect(0, y, 512, 12)
      for (let x = 0; x < 512; x += step) {
        const w = step - (j % 3 === 0 ? 14 : 4),
          h = j % 2 ? 47 : 32
        const lit = random()
        c.fillStyle = '#151832'
        c.fillRect(x + 1, y + 13, w + 3, h + 5)
        c.fillStyle =
          lit < 0.075
            ? '#ffe2a9'
            : lit < 0.16
              ? j % 3
                ? '#f896ac'
                : '#76dbff'
              : lit < 0.37
                ? '#232751'
                : '#1a244558'
        if (lit > 0.37) c.fillStyle = grad
        c.fillRect(x + 3, y + 16, w, h)
        c.fillStyle = '#f7ebff40'
        c.fillRect(x + 3, y + 17, w, 3)
        c.fillStyle = '#16193599'
        c.fillRect(x + 3, y + h * 0.6 + 15, w, 2)
        if (step === 64) c.fillRect(x + w * 0.5 + 3, y + 16, 2, h)
      }
      c.fillStyle = '#ffdaf337'
      c.fillRect(0, y + 10, 512, 2)
    }
    c.restore()
  }
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  ads.forEach(([title, sub, bg, fg], i) => {
    c.save()
    const [x, y] = advertising(i)
    c.translate(x - 3, y - 3)
    c.fillStyle = bg
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = fg
    c.strokeStyle = fg
    c.lineWidth = 3
    c.strokeRect(8, 8, 496, 112)
    for (let j = 0; j < 4; j++) {
      c.fillRect(20 + j * 7, 23, 4, 82)
      c.fillRect(487 - j * 7, 23, 4, 82)
    }
    c.font = 'italic 900 70px Bangers, Impact, sans-serif'
    c.fillText(title, 256, 56, 394)
    c.font = '900 24px Barlow, sans-serif'
    c.fillText(sub, 256, 100, 340)
    c.restore()
  })
  for (let n = 0; n < 4; n++) {
    c.save()
    c.translate(n * 512, 1408)
    const g = c.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, ['#f5706d', '#56cdff', '#ffc274', '#b480ff'][n])
    g.addColorStop(1, '#343260')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#fffbe3'
    for (let x = 0; x < 512; x += 64) c.fillRect(x + 10, 11, 49, 4)
    for (let j = 0; j < 3; j++) {
      c.fillStyle = '#161937a6'
      c.fillRect(0, 70 + 18 * j, 512, 4)
      for (let x = 0; x < 512; x += 10) {
        c.fillStyle = random() > 0.54 ? '#ffe6cd99' : '#36346499'
        c.fillRect(x, 70 + 18 * j, 7, -4 - random() * 12)
      }
    }
    c.fillStyle = '#141736'
    for (let x = 0; x < 512; x += 64) c.fillRect(x, 0, 4, 128)
    c.fillRect(0, 0, 512, 7)
    c.fillRect(0, 110, 512, 18)
    c.fillRect(0, 28, 512, 5)
    c.fillStyle = '#ffffff24'
    c.transform(1, 0, -0.66, 1, 0, 0)
    for (let x = 66; x < 575; x += 148) {
      c.fillRect(x, 0, 21, 128)
      c.fillRect(x + 26, 0, 6, 128)
    }
    c.restore()
  }
  const messages = [
    'ネオン',
    '港街',
    'BAY',
    'ホテル',
    'ラーメン',
    '映画館',
    'SAKE',
    'ミライ',
    'CAFE',
    'CLUB',
  ]
  for (const [i, label] of messages.entries()) {
    c.save()
    c.translate(i * 128, 1536)
    c.fillStyle = '#171331'
    c.fillRect(0, 0, 128, 384)
    const color = '#' + neon[i % neon.length].toString(16)
    c.strokeStyle = c.fillStyle = color
    c.shadowColor = color
    c.shadowBlur = 15
    c.lineWidth = 5
    c.strokeRect(11, 10, 106, 364)
    c.font = '900 72px "Noto Sans CJK JP",sans-serif'
    for (let j = 0; j < label.length; j++)
      c.fillText(label[j], 64, 28 + ((j + 0.5) * 328) / label.length, 90)
    c.restore()
  }
  // Roll-up doors, safety stripes and the inspection windows in the garage.
  c.save()
  c.translate(128, 1920)
  c.fillStyle = '#323051'
  c.fillRect(0, 0, 512, 128)
  for (let j = 0; j < 3; j++) {
    const x = j * 166 + 9
    c.fillStyle = '#151527'
    c.fillRect(x, 3, 161, 125)
    for (let y = 7; y < 128; y += 7) {
      c.fillStyle = y > 109 ? '#393550' : '#73758a'
      c.fillRect(x + 5, y, 151, 6)
      c.fillStyle = '#9b99a7'
      c.fillRect(x + 5, y, 151, 1)
    }
    for (let k = 0; k < 5; k++) {
      c.fillStyle = '#1c2038'
      c.fillRect(x + 7 + 30 * k, 40, 27, 22)
      c.fillStyle = '#c7936c'
      c.fillRect(x + 8 + 30 * k, 42, 25, 12)
    }
    c.fillStyle = '#ffe0a5'
    c.fillRect(x + 30, 1, 100, 3)
    for (let k = 0; k < 4; k++) {
      c.fillStyle = '#f7b734'
      c.fillRect(x, 76 + k * 12, 5, 7)
      c.fillRect(x + 156, 76 + k * 12, 5, 7)
    }
  }
  c.restore()
  landmarks.forEach((label, i) => {
    const [left, top] = advertising(12 + i)
    c.save()
    c.translate(left - 4, top - 4)
    c.fillStyle = ['#2b1940', '#102649', '#bd114d', '#074664'][i]
    c.fillRect(0, 0, 352, 128)
    c.fillStyle = ['#ff404a', '#3ffff3', '#ffe066', '#4ef8fe'][i]
    c.fillRect(8, 8, 336, 6)
    c.fillRect(8, 114, 336, 6)
    c.font = '900 57px Barlow, sans-serif'
    c.fillStyle = '#fffaf0'
    c.fillText(label, 176, 55, 317)
    c.fillStyle = '#c9d8fb'
    c.font = 'bold 19px sans-serif'
    c.fillText(
      ['ENERGY DIVISION', 'PORT VALE     •     03', 'CHANNEL   EIGHT', 'GRID   /   04'][i],
      176,
      94,
      310,
    )
    c.restore()
  })
  // The same atlas also carries two alpha-cutout crowns. Irregular clumps
  // of small leaves preserve the silhouette without drawing hundreds of branches.
  for (let kind = 0; kind < 2; kind++) {
    const palette = kind
      ? ['#69315d', '#ae4270', '#de678a', '#f18aa2', '#ffb8bd', '#ffe2cb']
      : ['#172242', '#123951', '#20555b', '#3f7d70', '#7ca96b', '#bfd894']
    c.save()
    c.translate(1280 + kind * 384, 1536)
    c.clearRect(0, 0, 384, 384)
    c.lineCap = 'round'
    c.strokeStyle = '#32243d'
    for (let j = 0; j < 22; j++) {
      c.lineWidth = 5 + random() * 3
      c.beginPath()
      c.moveTo(191, 380)
      c.lineTo(192 + random() * 64 - 32, 289)
      c.lineTo(192 + random() * 208 - 104, 150 + random() * 120)
      c.stroke()
    }
    for (let j = 0; j < 108; j++) {
      const a = random() * pi * 2,
        r = Math.sqrt(random()) * 119
      const x = 191 + Math.cos(a) * r,
        y = 180 + Math.sin(a) * r
      const leaf = Math.max(0, Math.min(4, Math.floor(4.4 - (y + x * 0.25) / 69 + random() * 0.65)))
      for (let k = 0; k < 94; k++) {
        const ang = random() * pi * 2,
          rad = Math.sqrt(random()) * 49
        const dx = Math.cos(ang) * rad,
          dy = Math.sin(ang) * rad
        c.fillStyle = palette[Math.max(0, Math.min(5, leaf + Math.floor(random() * 1.55 - dy * 0.032)))]
        c.beginPath()
        c.ellipse(x + dx, y + dy, 5 + random() * 8, 4 + random() * 4, ang * 0.2, 0, 2 * pi)
        c.fill()
      }
    }
    c.restore()
  }
  const map = texture(c)
  map.anisotropy = 2
  return new T.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.45 })
}

// One indexed mesh per block. Bake face shading and corner occlusion directly
// into its colours to leave the realtime budget for vehicles and the player.
type Vec = [number, number, number]
const white = 0xffffff
class Block {
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []
  private index: number[] = []
  private color = new T.Color()
  constructor(
    private originX: number,
    private originZ: number,
  ) {}
  quad(a: Vec, b: Vec, c: Vec, d: Vec, color: number, tile: Tile = solid, top = color) {
    const i = this.xyz.length / 3
    this.xyz.push(...a, ...b, ...c, ...d)
    const [x, y, w, h] = tile
    const u = x / size,
      v = 1 - y / size,
      r = u + w / size,
      bot = v - h / size
    this.uv.push(u, bot, r, bot, r, v, u, v)
    let { r: red, g, b: blue } = this.color.setHex(color)
    this.rgb.push(red, g, blue, red, g, blue)
    if (top !== color) this.color.setHex(top)
    const t = this.color
    this.rgb.push(t.r, t.g, t.b, t.r, t.g, t.b)
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  wall(
    x: number,
    z: number,
    nx: number,
    nz: number,
    y: number,
    w: number,
    h: number,
    col: number,
    tile: Tile = solid,
    top = col,
  ) {
    const a = x - (nz * w) / 2,
      b = x + (nz * w) / 2,
      c = z + (nx * w) / 2,
      d = z - (nx * w) / 2
    this.quad([a, y, c], [b, y, d], [b, y + h, d], [a, y + h, c], col, tile, top)
  }
  flat(x: number, z: number, y: number, w: number, d: number, col: number) {
    const a = x - w / 2,
      b = x + w / 2,
      c = z - d / 2,
      e = z + d / 2
    this.quad([a, y, e], [b, y, e], [b, y, c], [a, y, c], col)
  }
  box(x: number, z: number, y: number, w: number, d: number, h: number, col: number, top = col) {
    this.flat(x, z, y + h, w, d, top)
    for (const [nx, nz] of cardinal)
      this.wall(x + (nx * w) / 2, z + (nz * d) / 2, nx, nz, y, nx ? d : w, h, col, solid, top)
  }
  draw(scene: T.Scene, material: T.Material) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    geometry.setIndex(this.index)
    geometry.computeBoundingSphere()
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(this.originX, 0, this.originZ)
    mesh.matrixAutoUpdate = false
    mesh.updateMatrix()
    scene.add(mesh)
    return mesh
  }
}

function tree(block: Block, x: number, z: number, pink: boolean, scale: number) {
  const crown = 4.2 * scale
  block.box(x, z, 0, 1.7, 1.7, 0.48, 0x292738, 0x645379)
  block.box(x, z, 0.48, 0.31, 0.31, crown, ink, 0x4c3450)
  const tile: Tile = [1281 + (pink ? 384 : 0), 1537, 382, 382]
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3
    block.wall(x, z, Math.sin(a), Math.cos(a), crown * 0.53, 6.4 * scale, 6 * scale, white, tile)
  }
}
function lamp(b: Block, x: number, z: number, nx: number, nz: number, signal: boolean) {
  const pole = 0x252741
  const w = signal ? 4 : 2
  b.box(x, z, 0, 0.2, 0.2, 7.1, pole)
  b.box(x, z, 0, 0.38, 0.38, 1.1, ink, 0x454867)
  b.box(x + nx * w * 0.5, z + nz * w * 0.5, 6.94, nx ? w : 0.2, nx ? 0.2 : w, 0.16, pole, 0x777798)
  b.box(x + nx * w, z + nz * w, 6.78, nx ? 1.6 : 0.52, nx ? 0.52 : 1.6, 0.2, ink, 0x8882a3)
  b.box(x + nx * w, z + nz * w, 6.69, nx ? 1.4 : 0.48, nx ? 0.48 : 1.4, 0.1, 0xffebb5)
  if (signal) {
    b.box(x + nx * w, z + nz * w, 5.5, nx ? 0.75 : 0.4, nx ? 0.4 : 0.75, 1.3, 0x151326)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        b.wall(
          x + nx * w + nz * s * 0.21,
          z + nz * w - nx * s * 0.21,
          nz * s,
          -nx * s,
          5.73 + 0.33 * i,
          0.3,
          0.25,
          i === 0 ? 0x42ffb7 : 0x4b3e57,
        )
      }
    }
  }
}

// The relay straddles the approach to Midtown. Keep the support columns
// outside the traffic lanes and leave room below the truss for the camera.
function relayGantry(b: Block) {
  const x = -50,
    z = -68,
    mint = 0x54fcff
  for (const side of [-1, 1]) {
    const u = x + side * 13
    b.box(u, z, 0, 1.2, 1.3, 1.8, ink, 0x787393)
    b.box(u, z, 1.8, 0.65, 0.65, 7, 0x2c385b, 0x5e6792)
    b.box(u, z + 0.34, 2, 0.22, 0.04, 5, mint)
    b.box(u, z, 8.8, 0.75, 0.75, 0.14, mint)
    b.box(u, z, 9, 0.12, 0.12, 3.8, ink)
    b.box(u, z, 12.8, 0.23, 0.23, 0.2, 0xff6856)
    for (let k = 0; k < 4; k++) {
      b.box(u, z, 9.6 + 0.45 * k, 1.7 - k * 0.36, 0.13, 0.16, ink)
      b.wall(u, z + 0.66, 0, 1, 0.17 + 0.39 * k, 0.85, 0.18, 0xffaf30)
    }
  }
  for (const y of [7.2, 8.45]) {
    b.box(x, z, y, 26, 0.56, 0.25, ink, 0x948aad)
    b.box(x, z + 0.285, y, 26, 0.05, 0.064, mint)
  }
  for (let j = -13; j < 13; j += 2) {
    for (const sign of [-1, 1]) {
      const v = z + sign * 0.16
      const u = x + j + 1
      b.quad([u - 1, 7.4, v], [u - 0.77, 7.4, v], [u + 0.13, 8.5, v], [u - 0.1, 8.5, v], 0x46436a)
      b.quad([u + 0.77, 7.4, v], [u + 1, 7.4, v], [u + 0.1, 8.5, v], [u - 0.13, 8.5, v], 0x46436a)
    }
  }
  b.box(x, z, 6.6, 11, 0.88, 3.5, ink)
  for (const sign of [-1, 1]) {
    b.wall(x, z + sign * 0.45, 0, sign, 6.7, 10.8, 3.3, white, advertising(15))
    for (const i of [-9, -6, 6, 9]) b.wall(x + i, z + sign * 0.32, 0, sign, 7.7, 1.2, 0.3, mint)
  }
}

function towerLobby(b: Block) {
  // The recessed windows behind the canopy stay in shade at sundown.
  b.flat(-36.45, 0, 0.032, 2.7, 10.3, 0x3d2d55)
  b.flat(-37.73, 0, 0.033, 0.1, 10.3, 0xff6884)
  b.box(-34.55, 0, 0.06, 1.3, 10, 5.2, 0x181630, 0x383350)
  for (let i = -2; i <= 2; i++) {
    b.wall(-35.21, i * 1.98, -1, 0, 0.18, 1.8, 4.1, white, [1540 + (i + 2) * 63, 1411, 63, 122])
    b.wall(-35.24, i * 1.98, -1, 0, 0.2, 0.08, 4.1, ink)
  }
  b.box(-35.55, 0, 4.5, 3.8, 12.5, 0.55, 0x17162d, 0x767597)
  b.box(-35.55, 0, 5, 3.9, 12.6, 0.17, 0xff5362)
  b.box(-35.5, 0, 4.42, 3.75, 12.45, 0.1, 0xffe8bb)
  for (const sign of [-1, 1]) {
    b.box(-37, sign * 5.7, 0, 0.59, 0.7, 4.5, 0x372038, 0x522c4b)
    b.box(-37.31, sign * 5.7, 0.1, 0.06, 0.17, 4.3, 0xff6465)
  }
  b.box(-35.5, 0, 5.17, 0.72, 11, 3.6, ink)
  b.wall(-35.89, 0, -1, 0, 5.3, 10.7, 3.32, white, advertising(12))
}

function ferryStop(b: Block) {
  // Ferry shuttle shelter by the old docks, facing south.
  b.box(15, 34.9, 0, 10, 0.64, 3.3, 0x263159, 0x3c547a)
  b.wall(15, 35.25, 0, 1, 0.22, 9.8, 2.88, white, display(1))
  b.box(15, 35.55, 0.43, 6, 0.68, 0.22, ink, 0xffaf43)
  b.box(15, 35.55, 3.4, 11, 3, 0.36, ink, 0x71c6ff)
  b.box(15, 35.55, 3.31, 10.8, 2.6, 0.09, 0xffefc9)
  for (const x of [10.4, 19.6]) b.box(x, 36.6, 0, 0.28, 0.28, 3.4, ink, 0xcccde1)
  b.box(15, 35.8, 3.76, 10, 0.5, 2.8, ink)
  b.wall(15, 36.09, 0, 1, 3.86, 9.8, 2.58, white, advertising(13))
}

function districtBlock(scene: T.Scene, material: T.Material, rng: Rng, i: number, j: number) {
  const b = new Block(i * 100 + 50, j * 100 + 50)
  const dock = i < 2,
    garden = i >= 4,
    central = !dock && !garden
  const pick = (n: number) => Math.floor(rng() * n)
  const height = (dock ? 24 : garden ? 39 : 53) * (1 - j * 0.075)
  const accent = neon[pick(neon.length)]
  b.flat(0, 0, 0.02, 69, 69, 0x413952)
  const tall = height * (0.9 + rng() * 0.8) + 16
  // Setbacks and antennae break up the skyline above the shops.
  if (!dock || rng() > 0.5) {
    const w = 21 + pick(18)
    for (const [nx, nz] of cardinal) {
      const tile = facade(pick(4))
      for (let n = 10; n < tall; n += 32)
        b.wall(
          (nx * w) / 2,
          (nz * w) / 2,
          nx,
          nz,
          n,
          w,
          Math.min(tall - n, 32),
          nx ? 0xeeebff : 0xaea6ee,
          tile,
        )
    }
    b.box(0, 0, tall, w + 0.3, w + 0.3, 1, ink, accent)
    b.box(0, 0, tall + 1, w * 0.55, w * 0.55, 4, 0x343153, 0x716292)
    b.box(0, 0, tall + 4, 0.48, 0.48, 7, ink)
    b.box(0, 0, tall + 11, 0.6, 0.6, 0.62, 0xff3656)
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * 17,
        z = sz * 17
      const garage = i === 2 && j === 4 && sx === -1 && sz === 1
      const vale = i === 3 && j === 1 && sx === -1
      const relay = i === 2 && j === 3 && sx === -1 && sz === -1
      const h = vale ? 65 : garage ? 13 : 10 + Math.ceil((rng() * height) / 4) * 4
      const id = vale
        ? 12
        : relay
          ? 15
          : garage
            ? 0
            : dock
              ? 5 + pick(4)
              : garden
                ? [2, 9, 11, 10][pick(4)]
                : 1 + pick(11)
      const color = vale ? 0xff3956 : relay ? 0x64fbff : garage ? 0xffdc23 : neon[pick(neon.length)]
      const type = dock ? 4 + pick(4) : pick(6)
      b.box(x, z, h, 34, 34, 0.6, ink, 0x655f8e)
      b.box(x, z, h + 0.6, 33.9, 33.9, 0.25, color)
      b.box(x, z, h + 1, 11, 8, 2.7, 0x262545, 0x6c5a81)
      for (const [nx, nz] of cardinal) {
        if (nx * sx + nz * sz < 0) {
          b.wall(x + nx * 17, z + nz * 17, nx, nz, 0, 34, h, 0x44395e, facade(type))
          continue
        }
        const face = (
          t: number,
          out: number,
          y: number,
          w: number,
          high: number,
          c: number,
          tile?: Tile,
          top?: number,
        ) => {
          b.wall(
            x + nx * (17 + out) + nz * t,
            z + nz * (17 + out) - nx * t,
            nx,
            nz,
            y,
            w,
            high,
            c,
            tile,
            top,
          )
        }
        face(0, 0, 0, 34, 6, ink)
        const cool = nx < 0 ? 0xfff5e9 : nx > 0 ? 0x9fadde : nz > 0 ? 0xc8b6dc : 0xffdfbf
        const f = facade(type)
        for (let n = 6; n < h; n += 30) {
          const span = Math.min(h - n, 30)
          face(0, 0, n, 34, span, cool, [f[0], f[1], f[2], (f[3] * span) / 30])
        }
        const shutter = garage || (dock && (sx === 1 || sz === 1))
        for (const s of [-1, 1]) {
          const t = s * 8.25
          if (shutter) {
            face(t, 0.12, 0.04, 15.9, 3.8, white, [129, 1921, 510, 126])
            if (s < 0) face(0, 0.35, 4.15, 26, 1.6, white, advertising(id))
            continue
          }
          face(t, 0.1, 0.2, 15.7, 3.8, white, display(pick(4)))
          // Recessed door frames and the bright edge of the canopy.
          face(t, 0.15, 0.1, 3.25, 3.1, ink)
          face(t, 0.2, 0.25, 2.92, 2.8, 0xa8cdff, display(0))
          face(t, 0.25, 0.2, 0.13, 2.9, ink)
          const name = s < 0 ? id : pick(11) + 1
          if (!vale && (s === 1 || h <= 18)) face(t, 0.35, 4.1, 15.8, 1.6, white, advertising(name))
        }
        b.box(
          x + nx * 17.35,
          z + nz * 17.35,
          3.76,
          nx ? 0.7 : 33.95,
          nx ? 33.95 : 0.7,
          0.34,
          ink,
          0x514663,
        )
        face(0, 0.725, 3.84, 34, 0.14, color)
        face(0, 0.44, 5.8, 34, 0.18, 0x484163)
        for (const s of [-1, 1]) {
          face(s * 16.7, 0.1, 6, 0.55, h - 6, ink)
          if (central || garden) face(s * 16.4, 0.12, 6, 0.13, h - 6, color)
        }
        if ((sx === sz) !== (nz === 0)) {
          for (let yy = 10; yy < h - 1; yy += 4) face(0, 0.13, yy, 33, 0.42, 0x574a6a)
        }
        if ((garage || vale || relay || rng() > 0.58) && !(vale && nx < 0)) {
          face(0, 0.18, 6.15, 20.6, 6.2, ink)
          face(0, 0.26, 6.45, 20, 5.6, white, advertising(id))
        }
        if (vale) {
          for (let k = -13; k <= 13; k += 6.5) {
            face(k, 0.21, 13, 0.32, h - 13, 0x604577)
            face(k + 0.25, 0.27, 13, 0.11, h - 13, 0xff616d)
          }
          face(0, 0.33, 39, 26, 8.5, white, advertising(id))
        }
        if (!garage && !vale && (!dock || rng() > 0.6)) {
          const t = (rng() > 0.45 ? 1 : -1) * 12.3
          const u = x + nx * 18.6 + nz * t,
            v = z + nz * 18.6 - nx * t
          const sign = strip(pick(10))
          b.wall(u + nx * 1.5, v + nz * 1.5, nx, nz, 5.1, 0.32, 10, color)
          for (const s of [-1, 1]) {
            b.wall(u + nz * 0.14 * s, v - nx * 0.14 * s, nz * s, -nx * s, 5.1, 3, 10, white, sign)
          }
        }
      }
    }
  for (const [nx, nz] of cardinal) {
    const edge = (t: number): [number, number] => [nx * 36.55 + nz * t, nz * 36.55 - nx * t]
    const [x, z] = edge(36.55)
    lamp(b, x, z, nx, nz, true)
    const p = edge(0)
    if (!(i === 3 && j === 1 && nx === -1)) lamp(b, p[0], p[1], nx, nz, false)
    for (const t of garden ? [-29, -17, -7, 7, 17, 29] : [-24, 24]) {
      const [u, v] = edge(t)
      if (!dock || rng() > 0.6)
        tree(b, u, v, (garden && rng() < 0.78) || (central && rng() < 0.35), 0.9 + rng() * 0.28)
      else {
        b.box(u, v, 0, 1.2, 1.2, 1.85, 0x27213a, 0x64678d)
        b.wall(u + nx * 0.62, v + nz * 0.62, nx, nz, 0.52, 1.05, 1.25, 0xa1ebff, display(1))
      }
    }
  }
  if (i === 2 && j === 3) relayGantry(b)
  if (i === 3 && j === 1) towerLobby(b)
  if (i === 0 && j === 1) ferryStop(b)
  b.draw(scene, material)
}

function harbor(scene: T.Scene, material: T.Material, rng: Rng) {
  const b = new Block(300, 300)
  // Coastal guardrail framing the bay, with alternating signal lights.
  b.flat(0, 0, -1.5, 2500, 2500, 0x28558a)
  for (const [nx, nz] of cardinal) {
    b.wall(nx * 313, nz * 313, -nx, -nz, 0, 626, 0.82, 0x242545, solid, 0x9980aa)
    b.wall(nx * 312.94, nz * 312.94, -nx, -nz, 0.77, 626, 0.08, 0xffce99)
    for (let i = -310; i <= 310; i += 20) {
      const x = nx * 313 + nz * i,
        z = nz * 313 - nx * i
      b.box(x, z, 0, 0.55, 0.55, 1.3, ink, 0x3a446d)
      b.box(x, z, 1.3, 0.55, 0.55, 0.16, 0x7dfaff)
    }
    for (let k = 0; k < 125; k++) {
      const d = 323 + rng() * 135,
        t = (rng() - 0.5) * 822
      b.flat(
        nx * d + nz * t,
        nz * d - nx * t,
        -1.42,
        nx ? 0.7 : 12,
        nx ? 12 : 0.7,
        k % 3 ? 0x849bce : 0xe6abd5,
      )
    }
    for (let i = -480; i < 480; i += 26) {
      const d = 437 + rng() * 78,
        h = 12 + rng() * 64
      const x = nx * d + nz * i,
        z = nz * d - nx * i
      b.box(x, z, -2, 32, 32, h, 0x443762, 0x9777af)
      b.wall(
        x - nx * 16.1,
        z - nz * 16.1,
        -nx,
        -nz,
        0,
        31,
        h - 3,
        0xd4accb,
        facade(Math.floor(rng() * 8)),
      )
      if (h > 55) {
        b.box(x, z, h - 2, 14, 14, 7, 0x625c8d)
        b.box(x, z, h, 0.8, 0.8, 16, ink)
      }
    }
  }
  b.draw(scene, material)
  // Piers and ferry at Port Vale, visible on the final approach along the quay.
  const port = new Block(0, 0)
  for (const z of [46, 70, 92, 212, 408, 428, 536]) {
    port.box(-29, z, -1.5, 32, 7, 1.6, 0x33365c, 0x817297)
    for (const x of [-15, -27, -43]) {
      port.box(x, z - 3, 0, 0.76, 0.76, 1.28, ink, 0xffcd99)
      port.box(x, z + 3, 0, 0.76, 0.76, 1.28, ink, 0xffcd99)
    }
  }
  for (let j = 0; j < 3; j++) {
    const x = -11 - j * 5
    // Containers sit on the outer quay, clear of the playable road.
    port.box(x - 7, 70, 0, 4.8, 4.5, 2.9, ink, j === 1 ? 0xe57c47 : 0x4481aa)
  }
  for (const z of [412, 432]) port.box(-15, z, -1, 0.54, 0.54, 10, ink, 0x6875ae)
  port.box(-15, 422, 4.5, 1, 22, 5, ink, 0x423c68)
  port.wall(-14.45, 422, 1, 0, 4.8, 21, 4.4, white, advertising(13))
  port.box(-48, 395, -1.4, 15, 44, 3.7, 0x0f1a3d, 0x37518d)
  port.box(-48, 395, 2.3, 15, 44, 0.7, 0xff634d)
  port.box(-48, 395, 3, 14.5, 43, 2.5, 0xb9c6d8, white)
  for (let i = 0; i < 2; i++) {
    const y = 5.5 + i * 3
    port.box(-48, 396, y, 12, 33, 2.6, 0x8589a3, white)
    port.box(-48, 396, y + 2.59, 13, 34, 0.41, 0xe8e9ff)
    for (let k = -7; k < 8; k++)
      port.wall(-41.99, 396 + k * 2, 1, 0, y + 0.52, 1.52, 1.58, k % 4 === 1 ? 0xffd08b : 0x313252)
  }
  port.box(-48, 384, 11.5, 8, 9, 2.5, 0x243659, 0x868af2)
  port.box(-48, 384, 14, 9, 10, 0.5, white)
  port.box(-48, 399, 11.5, 5, 5, 6, 0xca4b4f)
  port.box(-48, 399, 17.5, 5, 5, 1, ink)
  port.box(-48, 384, 14, 0.16, 0.16, 7, 0x787587)
  port.box(-48, 384, 20.7, 0.48, 0.48, 0.58, 0xff2846)
  // Pointed bow, lifeboats and railings on the upper deck.
  for (const side of [-1, 1]) {
    const bow = (low: number, high: number, shade: number, light: number) => {
      const points: Vec[] = [
        [-48 + side * 7.5, low, 373],
        [-48, low, 367],
        [-48, high, 363],
        [-48 + side * 7.5, high, 373],
      ]
      const [a, b, c, d] = points
      if (side > 0) port.quad(a, b, c, d, shade, solid, light)
      else port.quad(b, a, d, c, shade, solid, light)
    }
    bow(-1.5, 2.3, 0x101731, 0x37518d)
    bow(2.3, 3, 0xff634d, 0xffad7e)
    port.box(-48 + side * 5.5, 393, 11.5, 1.3, 9, 0.67, 0xd84934, 0xffbd4f)
    for (let j = 0; j < 3; j++) port.box(-48 + side * 5.5, 390 + 3 * j, 11.5, 1.4, 0.27, 0.76, white)
    for (let j = -7; j < 8; j++) {
      port.box(-48 + side * 6.45, 396 + j * 2.2, 11.5, 0.075, 0.075, 0.8, ink)
      port.wall(-48 + side * 7.27, 396 + j * 2.2, side, 0, 3.87, 0.87, 0.67, 0x282a49)
    }
    port.box(-48 + side * 6.45, 396, 12.25, 0.13, 32.7, 0.1, white)
  }
  port.wall(-41.89, 399, 1, 0, 6.5, 8.2, 2.6, white, advertising(13))
  port.draw(scene, material)
  // The broadcast mast is a navigation landmark in the north-east.
  const tower = new Block(580, -28)
  tower.box(0, 0, -2, 45, 28, 12, 0x303951, 0x8f839a)
  tower.wall(0, 14.1, 0, 1, 1.5, 33, 8, white, advertising(14))
  for (let i = 0; i < 15; i++) {
    const w = 13 - i * 0.78
    const y = 10 + 5 * i,
      col = i % 4 < 2 ? 0xd14f53 : 0xffe5b4
    tower.box(0, 0, y, 2 * w, 2 * w, 0.46, col)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        tower.box(sx * (w - 0.4), sz * (w - 0.4), y, 0.92, 0.92, 5, col)
        // X-braces are thin facing plates with a gap between tiers.
        for (const s of [-1, 1]) {
          const low = w - 0.45,
            up = w - 1.2
          const a = s * low,
            b = s * up
          const xx = sx * low,
            zz = sz * low
          if (sx === sz) {
            tower.quad(
              [a - 0.26, y, zz],
              [a + 0.26, y, zz],
              [-b + 0.26, y + 5, zz],
              [-b - 0.26, y + 5, zz],
              col,
            )
            tower.quad(
              [xx, y, a + 0.26],
              [xx, y, a - 0.26],
              [xx, y + 5, -b - 0.26],
              [xx, y + 5, -b + 0.26],
              col,
            )
          }
        }
      }
    if (i === 8) {
      tower.box(0, 0, y, 18, 18, 4, 0x1a2242, 0x605fe5)
      tower.box(0, 0, y + 4, 20, 20, 0.7, 0xff7f62)
    }
  }
  tower.box(0, 0, 85, 0.5, 0.5, 13, 0xb94424)
  tower.box(0, 0, 98, 1, 1, 1, 0xff6445)
  tower.draw(scene, material)
  // Ferris wheel on the west pier.
  const wheel = new Block(-53, 316)
  wheel.box(0, 0, -2, 34, 89, 2, 0x1d2146, 0x99769f)
  const segment = (y0: number, z0: number, y1: number, z1: number, w: number, color: number) => {
    const a = Math.atan2(z1 - z0, y1 - y0)
    const dy = (Math.sin(a) * w) / 2,
      dz = (-Math.cos(a) * w) / 2
    for (const s of [-1, 1])
      wheel.quad(
        [s, y0 - dy, z0 - dz],
        [s, y0 + dy, z0 + dz],
        [s, y1 + dy, z1 + dz],
        [s, y1 - dy, z1 - dz],
        color,
      )
  }
  for (const s of [-1, 1]) segment(0, s * 12, 49, 0, 1.35, 0x704888)
  for (let j = 0; j < 32; j++) {
    const a = (pi * j) / 16,
      b = a + pi / 16
    for (const r of [36, 39])
      segment(
        49 + Math.sin(a) * r,
        Math.cos(a) * r,
        49 + Math.sin(b) * r,
        Math.cos(b) * r,
        0.51,
        r === 39 ? 0xffd99b : 0xff5f90,
      )
    const y = 49 + Math.sin(a) * 39,
      z = Math.cos(a) * 39
    segment(49, 0, y, z, 0.14, 0x73ecfe)
    if (j % 2 === 0) wheel.box(0, z, y - 2, 4, 3, 3, ink, neon[j % neon.length])
  }
  wheel.box(0, 0, 47, 5, 4, 4, 0xff743f, 0xffdf70)
  wheel.draw(scene, material)
}

// A patrol helicopter orbits above the relay. The hull, glazing and gear
// share the city material and the rotor is a second small draw call.
function patrol(scene: T.Scene, material: T.Material) {
  const body = new Block(197, 337)
  const rotor = new Block(0, 0)
  const rows = [
    [3.1, -0.32, 0.16, 0.17],
    [2.53, -0.06, 1, 0.84],
    [1.1, 0.1, 1.32, 1.25],
    [-1.6, 0.1, 1.29, 1.26],
    [-2.27, 0.16, 0.91, 0.87],
    [-3, 0.33, 0.42, 0.45],
    [-8.2, 0.79, 0.2, 0.18],
  ]
  const ring = (j: number, i: number): Vec => {
    const [z, y, w, h] = rows[j]
    const a = (i * pi) / 6
    return [Math.cos(a) * w, y + Math.sin(a) * h, z]
  }
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < 12; i++) {
      const glass = j < 3 && i < 6 && (j === 1 || i === 0 || i === 5)
      const dark = i < 6 ? 0x29314a : 0x101024
      const tint = glass ? (i < 3 ? 0x3bb5dd : 0x5b759e) : dark
      body.quad(
        ring(j, i),
        ring(j + 1, i),
        ring(j + 1, i + 1),
        ring(j, i + 1),
        tint,
        solid,
        glass ? 0x15273c : dark,
      )
    }
  // Windscreen frame, light pod, red and blue running lights.
  body.quad([-0.065, -0.1, 2.85], [0.065, -0.1, 2.85], [0.065, 1.4, 1.1], [-0.065, 1.4, 1.1], ink)
  body.box(0, 2.62, -0.61, 0.62, 0.93, 0.48, ink)
  body.wall(0, 3.1, 0, 1, -0.57, 0.53, 0.34, 0xfff7cc)
  for (const s of [-1, 1]) {
    body.box(s * 1.25, 0, -1.61, 0.15, 4.45, 0.12, ink, 0x78738a)
    for (const t of [-1, 1]) body.box(s * 1.15, t * 1.04, -1.55, 0.11, 0.16, 1.28, ink)
    body.box(s * 1.28, 0.48, -0.16, 0.19, 0.26, 0.23, s < 0 ? 0xff3b43 : 0x22baff)
    body.box(s * 0.78, -0.35, 1, 0.55, 2, 0.42, ink, 0x4b4260)
    body.wall(0, -7.77, s, 0, 0.8, 1.19, 1.93, ink)
    body.wall(0, -7.77, s, 0, 2.47, 1.19, 0.13, 0xff6547)
  }
  body.box(0, -7.23, 0.7, 3.35, 0.8, 0.11, ink, 0x555671)
  body.box(0, 0, 1.15, 0.3, 0.3, 0.85, ink)
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2,
      dx = Math.cos(a),
      dz = Math.sin(a)
    const blade = (s: number, t: number): Vec => [dx * s - dz * t, 0, dz * s + dx * t]
    // Blades are seen primarily from the street below.
    rotor.quad(blade(0, -0.07), blade(7, -0.18), blade(7, 0.17), blade(0, 0.07), 0x1a162a)
    rotor.quad(blade(6.6, -0.18), blade(6.84, -0.18), blade(6.84, 0.16), blade(6.6, 0.16), 0xffed89)
  }
  const aircraft = body.draw(scene, material)
  const blades = rotor.draw(scene, material)
  aircraft.add(blades)
  blades.position.y = 2
  blades.updateMatrix()
  blades.renderOrder = 1
  aircraft.position.y = 17
  aircraft.updateMatrix()
  // Transform both meshes together only when the craft is visible.
  aircraft.onBeforeRender = () => {
    const t = performance.now() * 0.001
    aircraft.position.set(
      197 + 4 * Math.sin(t * 0.55),
      17 + Math.sin(t * 0.91),
      337 + 8 * Math.sin(t * 0.3),
    )
    aircraft.rotation.set(0.07, 0.72 + 0.4 * Math.sin(t * 0.4), 0.05 * Math.cos(t * 0.5))
    blades.rotation.y = t * 29
    aircraft.updateMatrix()
    blades.updateMatrix()
    aircraft.updateMatrixWorld(true)
  }
}

export function createCity(scene: T.Scene) {
  let seed = 313
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const road = new T.Mesh(new T.PlaneGeometry(632, 632), asphalt(random))
  road.rotation.x = -pi * 0.5
  road.position.set(300, 0, 300)
  scene.add(road)
  const material = atlas(random)
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) districtBlock(scene, material, random, i, j)
  harbor(scene, material, random)
  patrol(scene, material)
}
