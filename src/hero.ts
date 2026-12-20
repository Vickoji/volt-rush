// Inked in quarter units, with pivots at the hip, shoulder and neck.
type Ctx = CanvasRenderingContext2D
const ink = '#050620',
  night = '#111331',
  blue = '#292f65',
  steel = '#515a9d',
  ice = '#86a3eb'
const amber = '#ca5b0c',
  gold = '#ffbe0e',
  sun = '#fff391',
  electric = '#16edff',
  hot = '#edffff'
const plates = new Map<string, Path2D>()
function plate(c: Ctx, color: string, d: string, width = 0, rim = false) {
  let path = plates.get(d)
  if (!path) {
    path = new Path2D(d)
    plates.set(d, path)
  }
  if (rim) {
    c.strokeStyle = '#77eaff'
    c.lineWidth = width + 5
    c.stroke(path)
  }
  if (color) {
    c.fillStyle = color
    c.fill(path)
  }
  if (width) {
    c.strokeStyle = ink
    c.lineWidth = width
    c.stroke(path)
  }
}

function pivot(c: Ctx, x: number, y: number, a: number) {
  c.translate(x, y)
  c.rotate(a)
  c.translate(-x, -y)
}

function legs(c: Ctx, t: number, tilt: number, rush: boolean) {
  c.save()
  pivot(c, -44, 15, 0.03 * Math.sin(5 * t) + 0.16 * tilt + (rush ? 0.07 : 0))
  plate(
    c,
    night,
    'M-37 9 Q-62 -5 -98 2 L-127 8 -146 4 -164 12 -199 17 -211 9 -224 15 -227 40 -207 45 -170 39 -131 36 -114 39 -62 36Z',
    6,
    true,
  )
  plate(c, blue, 'M-203 22 L-162 16 -146 9 -132 13 -113 11 -96 5 -61 5 -96 19 -158 27 -179 34 -205 37Z')
  plate(c, steel, 'M-164 16 L-145 8 -133 13 -147 15 -156 22 -183 24Z M-221 17 L-210 12 -218 27 -222 34Z')
  plate(c, ink, 'M-213 13 L-207 18 -209 30 -202 43 -214 38Z M-136 36 L-144 27 -130 11 -137 25 -123 37Z')
  plate(
    c,
    gold,
    'M-190 17 L-181 16 -183 27 -170 38 -181 40 -192 30Z M-126 11 L-99 4 -97 13 -122 17 -110 24 -126 20Z',
  )
  plate(c, electric, 'M-219 40 L-180 35 -167 29 -127 30 -155 34 -168 39 -201 43Z')
  c.restore()

  c.save()
  pivot(c, -51, 23, -0.088 * Math.sin(4 * t - 0.5) + 0.12 * tilt + (rush ? 0.28 : 0))
  // Foreshortened thigh, knee and folded boot.
  plate(
    c,
    night,
    'M-62 12 L-36 19 Q-12 31 8 58 L14 74 6 94 -11 99 -32 96 Q-58 113 -93 109 L-114 123 -132 124 -140 109 -124 84 -111 80 -99 85 -48 73 Q-68 56 -72 34Z',
    7,
    true,
  )
  plate(c, blue, 'M-67 24 Q-64 57 -33 70 L-25 82 -4 69 2 56 -30 28Z')
  plate(c, steel, 'M-54 40 L-21 35 2 58 -8 68 -12 55 -22 45 -39 47Z')
  plate(
    c,
    ink,
    'M-59 55 L-45 53 -29 69 -44 64 -42 74 -65 79 -40 79 -54 86 -88 88 -97 99 -55 98 -31 95 -19 94 -17 85 -29 78Z',
  )
  plate(c, gold, 'M-60 47 L-35 42 -12 49 -21 39 -36 35 -65 39Z')
  plate(c, sun, 'M-42 41 L-33 38 -20 42 -13 48 -29 41Z')
  plate(
    c,
    blue,
    'M-99 87 L-59 79 -38 80 -55 93 -89 99Z M-130 101 L-120 87 -111 84 -103 90 -112 103 -134 115Z',
  )
  plate(c, steel, 'M-95 88 L-59 79 -38 80 -53 86 -72 85Z M-132 104 L-123 87 -112 84 -118 90Z')
  plate(c, gold, 'M-108 86 L-99 87 -90 100 -68 102 -96 107 -110 99Z')
  plate(c, blue, 'M-24 66 L-3 55 9 66 9 81 1 95 -20 91 -31 82Z', 5)
  plate(c, steel, 'M-25 71 L-3 58 6 68 -4 77 -23 82Z')
  plate(c, ice, 'M-24 70 L-4 58 0 59 -6 65Z')
  plate(
    c,
    ink,
    'M-5 67 L-23 81 -13 71Z M-7 73 L-18 81 -13 75Z M-21 87 L-5 88 -8 90Z M-58 33 L-54 40 -59 37Z M-38 49 L-31 65 -39 54Z',
  )
  plate(
    c,
    electric,
    'M-135 119 L-124 121 -112 109 -119 121 -131 123Z M-75 106 L-33 91 -12 96 -34 97 -52 105Z M-60 60 L-42 64 -35 74 -50 69Z',
  )
  c.restore()
}

function body(c: Ctx, t: number, tilt: number) {
  c.save()
  pivot(c, -10, -27, -0.115 + Math.sin(t * 5 + 1) * 0.064 + tilt * 0.15)
  // The far arm trails along the top of the silhouette.
  plate(
    c,
    blue,
    'M-3 -27 Q-20 -58 -49 -55 L-84 -59 -102 -71 -121 -71 -135 -62 -131 -45 -111 -39 -100 -42 -58 -23 -23 -17Z',
    6,
    true,
  )
  plate(c, night, 'M-117 -58 L-96 -47 -66 -42 -68 -50 -37 -51 -49 -35 -75 -32 -103 -40 -129 -46Z')
  plate(c, steel, 'M-122 -67 L-105 -69 -93 -60 -100 -57Z M-92 -55 L-80 -54 -54 -50 -80 -47Z')
  plate(
    c,
    gold,
    'M-130 -60 L-120 -68 -115 -64 -124 -55 -123 -49 -130 -50Z M-110 -67 L-101 -66 -98 -62 -110 -55 -110 -44 -118 -46 -118 -57Z M-78 -56 L-71 -55 -78 -44 -78 -37 -85 -40 -85 -45Z',
  )
  plate(c, electric, 'M-91 -46 L-67 -41 -56 -32 -69 -36Z')
  c.restore()
  plate(
    c,
    ink,
    'M-73 27 L-70 5 -55 -3 Q-33 -42 -4 -46 L36 -36 60 -13 54 12 Q43 35 20 32 L3 33 -22 42 -48 42Z',
    7,
    true,
  )
  plate(
    c,
    blue,
    'M-64 21 L-42 -5 -19 3 -41 30 -38 36Z M-28 20 L-17 -6 -3 -1 -10 15Z M-22 27 L-10 21 0 23 -4 31 -21 36Z',
  )
  plate(c, steel, 'M-62 11 L-57 2 -39 -17 -33 -8Z M-30 14 L-12 -9 -16 6Z')
  plate(c, gold, 'M-62 9 L-48 13 -36 31 -39 38 -54 20 -69 16Z', 3)
  plate(c, steel, 'M-62 9 L-69 16 -66 25 -57 29 -51 18 -53 12Z', 3)
  plate(c, ice, 'M-63 11 L-68 16 -59 23 -62 15 -55 14Z')
  plate(c, blue, 'M1 -22 L42 -12 53 7 41 21 24 30 4 25 -6 16Z', 4)
  plate(c, gold, 'M-20 16 L-9 5 1 8 23 -8 36 -4 4 14 -4 13 -14 19 1 29 -23 22Z')
  plate(c, electric, 'M6 24 L30 14 44 18 54 7 48 21 27 28 30 21Z M-53 -1 L-45 -12 -28 -21 -32 -14Z')
  plate(c, hot, 'M24 18 L31 15 44 19 38 21 31 18Z')
}

// A traveling wave. The outer strip billows and the inner one trails at a
// different frequency. Staggered cuts and hard folds retain the ink silhouette.
function scarf(c: Ctx, t: number, tilt: number, rush: boolean, tail: boolean) {
  const length = (tail ? 330 : 440) + (rush ? 36 : 0)
  const wave = (tail ? 1.14 : 1) * (rush ? 15 : 9.5) * t + (tail ? 3 : 0)
  const width = tail ? 29 : 45
  const profile = (p: number) => {
    const phase = 8 * p - wave
    const swing = Math.sin(phase) * (rush ? 11 : 24) * p
    return {
      y:
        -47 -
        Math.sin(Math.PI * Math.min(1, p * 1.4)) * (21 + tilt * 12) +
        (tail ? p * 12 : -p * 37) +
        swing -
        tilt * p * 43 +
        4 * p * Math.sin(phase * 2 + p),
      w: width * (1 - 0.37 * p + 0.13 * Math.cos(phase * 1.7)),
      fold: Math.sin(phase + 0.2),
    }
  }
  const edge = (p: number, k: number) => {
    const { y, w } = profile(p)
    c.lineTo(30 - length * p, y + k * w)
  }
  c.beginPath()
  for (let i = 0; i <= 26; i++) edge(i / 26, -0.5)
  edge(0.963, -0.15)
  edge(0.98, -0.2)
  edge(0.922, 0.15)
  edge(1.03, 0.53)
  for (let i = 25; i >= 0; i--) edge(i / 26, 0.5)
  c.closePath()
  c.lineWidth = 7
  c.strokeStyle = ink
  c.stroke()
  c.fillStyle = tail ? '#ffae00' : gold
  c.fill()
  c.save()
  c.clip()
  c.fillStyle = tail ? '#d76705' : '#e77900'
  c.beginPath()
  for (let i = 0; i <= 27; i++) {
    const p = i / 26
    edge(p, 0.235 + 0.21 * profile(p).fold)
  }
  edge(1.04, 3)
  edge(0, 3)
  c.fill()
  c.fillStyle = tail ? gold : sun
  c.beginPath()
  for (let i = 0; i <= 26; i++) {
    const p = i / 26
    edge(p, -0.35 + 0.17 * profile(p).fold)
  }
  edge(1, -3)
  edge(0, -3)
  c.fill()
  c.beginPath()
  edge(0.1, 0.08)
  edge(0.16, 0.14)
  edge(0.32, 0.56)
  edge(0.19, 0.39)
  edge(0.08, 0.09)
  edge(0.25, 0.31)
  c.fillStyle = amber
  c.fill()
  c.restore()
}

function collar(c: Ctx) {
  plate(c, gold, 'M-19 -52 L13 -65 50 -48 88 -37 81 -21 53 -11 23 -18 2 -26 -20 -24 -11 -37 -28 -45Z', 6)
  plate(
    c,
    amber,
    'M-22 -45 L8 -51 -5 -43 10 -42 1 -34 -13 -30 -6 -36Z M15 -52 Q33 -27 75 -33 L67 -22 80 -26 52 -15 21 -28Z',
  )
  plate(c, sun, 'M-16 -54 L15 -63 -11 -50Z M6 -40 Q35 -16 72 -22 Q37 -11 6 -40Z')
}

function head(c: Ctx, t: number, tilt: number, rushing: boolean, charged: boolean) {
  c.save()
  pivot(c, 57, -50, 0.028 * Math.sin(t * 5 + 0.8) + tilt * 0.16 + (rushing ? 0.08 : 0))
  // Cheek and jaw in profile, with a hot rim along the bridge of the nose.
  plate(
    c,
    '#f8ab67',
    'M31 -81 L80 -104 97 -83 96 -69 103 -58 98 -55 98 -47 95 -45 96 -39 92 -32 82 -32 54 -43 39 -58Z',
    5,
    true,
  )
  plate(c, '#b74227', 'M31 -83 L87 -99 90 -84 80 -73 65 -66 61 -54 73 -42 86 -34 53 -47 45 -64Z')
  plate(c, '#fff4c4', 'M97 -78 L98 -67 103 -58 97 -59 94 -68Z M94 -44 L93 -35 84 -36Z')
  plate(c, ink, 'M74 -53 L79 -54 94 -54 98 -53 97 -44 92 -43 80 -46Z')
  plate(c, hot, 'M79 -52 L94 -52 95 -46 84 -48Z')
  plate(c, '#872b17', 'M78 -43 L85 -41 93 -40 87 -39Z M62 -61 L68 -64 66 -60Z')
  plate(c, '#c45c32', 'M74 -56 L89 -63 81 -55 71 -52Z M73 -53 L80 -58 75 -51Z')
  plate(c, ink, 'M62 -80 L94 -72 96 -67 90 -66 Q77 -55 67 -68 L65 -73Z')
  plate(c, electric, 'M56 -75 L92 -68 86 -64 78 -63Z')
  plate(c, hot, 'M67 -73 L90 -68 85 -66 79 -65Z')
  plate(c, '#0275c8', 'M82 -70 L86 -69 85 -65 82 -65Z')
  plate(c, hot, 'M82 -68 L84 -68 84 -66 82 -66Z')
  // Ink spikes with hard blue streaks. Keep the lower edge clear of the eye.
  plate(
    c,
    ink,
    'M81 -89 Q80 -76 68 -65 L70 -81 54 -61 50 -52 42 -59 33 -45 33 -55 14 -50 23 -65 Q2 -62 -11 -74 L9 -75 Q-8 -83 -21 -105 L8 -94 Q-6 -111 -6 -128 Q11 -112 35 -113 L23 -138 Q46 -116 61 -122 L54 -142 Q72 -135 80 -117 Q89 -123 94 -131 L92 -114 Q108 -117 113 -124 Q111 -107 97 -101 Q104 -94 112 -95 L103 -86 105 -72 95 -77 92 -88 86 -82Z',
    4,
    true,
  )
  plate(
    c,
    blue,
    'M-3 -122 Q11 -107 34 -110 Q53 -113 66 -95 Q44 -104 35 -97 Q11 -99 -3 -122Z M30 -129 Q58 -105 73 -111 L80 -101 71 -105 Q43 -105 30 -129Z M-8 -90 L19 -84 4 -100 Q30 -80 60 -95 L43 -83 17 -79Z M70 -123 L59 -137 68 -117 79 -106Z M-3 -73 Q30 -71 49 -83 L36 -70Z M100 -110 L93 -99 83 -96Z',
  )
  plate(
    c,
    '#046dec',
    'M-9 -111 Q12 -85 34 -95 Q53 -104 67 -97 Q53 -97 37 -88 Q10 -78 -9 -111Z M4 -79 Q22 -71 45 -84 L64 -88 Q45 -83 33 -71 L12 -68 26 -76Z M51 -101 Q23 -106 12 -121 L35 -111Z',
  )
  plate(
    c,
    electric,
    'M-6 -116 Q9 -91 29 -92 L42 -95 27 -89 Q2 -92 -6 -116Z M-9 -102 L4 -96 12 -87Z M10 -72 L29 -76 18 -71Z M8 -116 L31 -109 43 -103Z',
  )
  plate(
    c,
    steel,
    'M63 -130 L74 -118 76 -112Z M91 -109 L105 -116 95 -107 86 -103Z M83 -96 Q78 -94 78 -84 L74 -78 Q73 -90 83 -96Z M101 -92 L93 -94 102 -84Z',
  )
  plate(c, '#e37641', 'M59 -69 Q44 -80 47 -66 Q49 -53 59 -54Z', 3)
  plate(c, ink, 'M50 -68 Q58 -71 56 -60 L54 -65 51 -65Z')
  plate(c, '#964020', 'M69 -60 L75 -56 70 -58Z M66 -55 L72 -52 66 -53Z M64 -50 L73 -47 65 -48Z')
  if (rushing || charged) {
    plate(c, electric, 'M84 -68 L40 -75 22 -73 -43 -91 18 -79 41 -81Z')
    plate(c, hot, 'M88 -67 L43 -78 17 -75 49 -76Z')
  }
  c.restore()
}

function arm(c: Ctx) {
  // Shoulder and biceps.
  plate(
    c,
    blue,
    'M5 0 Q-6 -19 14 -33 Q33 -45 51 -30 L67 -21 98 -19 116 9 86 18 Q65 22 52 14 Q18 23 5 0Z',
    6,
  )
  plate(c, night, 'M17 -4 L44 -26 58 -16 91 -16 68 -4 95 1 85 14 53 14 58 8 29 15Z')
  plate(c, steel, 'M12 -26 Q27 -40 50 -27 L38 -27 15 -9 11 3 6 -8Z M42 1 L62 -13 78 -14 60 -5 56 3Z')
  plate(c, gold, 'M7 -27 L31 -34 50 -25 23 -25 5 -5Z M70 -16 L80 -16 69 2 76 14 66 12 60 2Z')
  plate(c, sun, 'M10 -27 L29 -31 21 -28 6 -17Z')
  plate(c, electric, 'M-7 -3 L12 3 34 -18 47 -18 16 9Z M76 4 L108 -9 95 4 76 9Z')
  plate(c, hot, 'M9 4 L30 -12 15 6Z')
  // Overlapping vambrace with luminous vent and a gold frame.
  plate(c, night, 'M78 10 L92 -21 94 -32 111 -28 121 -36 154 -38 172 -27 176 -1 152 16 97 23Z', 6, true)
  plate(c, steel, 'M89 3 L97 -27 110 -22 129 -34 150 -32 158 -22 118 -13 94 11Z')
  plate(c, blue, 'M97 14 L118 -11 148 -15 147 4 109 16Z')
  plate(c, ice, 'M94 -5 L99 -23 113 -20 105 -16Z M120 -27 L131 -33 151 -33 156 -29Z')
  plate(c, gold, 'M119 -34 L135 -36 126 -23 121 3 135 13 119 16 106 6 110 -16Z', 3)
  plate(c, sun, 'M119 -32 L131 -33 118 -22 111 -10Z')
  plate(c, ink, 'M83 14 L109 8 118 17 96 20Z M143 -34 L152 -34 140 -9 144 9 135 10 130 -7Z')
  plate(c, electric, 'M94 4 L131 -13 169 -17 168 -11 137 -5 125 1Z')
  plate(c, hot, 'M113 0 L134 -9 164 -15 142 -7Z')
  plate(
    c,
    ink,
    'M117 -21 L123 -26 116 -17Z M114 -13 L122 -22 116 -14Z M100 -19 L100 -8 98 -14Z M103 -20 L102 -11 101 -15Z M105 -20 L105 -12 104 -14Z M65 -16 L50 -15 59 -13Z M36 -30 L22 -25 30 -29Z M-4 -6 L0 -16 -1 -7Z',
  )
  plate(c, hot, 'M19 -37 L40 -36 56 -24 38 -32Z M93 -28 L112 -25 106 -22Z')
}

function knuckles(c: Ctx) {
  plate(
    c,
    night,
    'M151 -38 L166 -50 188 -49 203 -55 218 -53 225 -42 223 -30 226 -21 222 -10 223 -1 218 6 215 17 191 23 163 16 151 8 144 -15Z',
    7,
    true,
  )
  plate(c, blue, 'M146 -12 L157 -37 184 -45 178 -25 190 -12 178 4 155 4Z')
  plate(c, steel, 'M149 -20 L156 -35 177 -45 185 -46 163 -32Z')
  plate(c, gold, 'M154 -36 L166 -48 180 -46 167 -36 162 -10 168 7 157 2 150 -11Z', 3)
  plate(c, sun, 'M156 -36 L166 -46 175 -46 160 -33Z')
  plate(c, steel, 'M163 3 L184 -8 198 -9 207 1 188 14 170 13Z', 4)
  plate(c, ice, 'M169 3 L184 -7 195 -7 184 -2Z')
  // Knuckles are individually articulated plates which taper to the pinky.
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(179 + (i === 0 ? 2 : i === 3 ? -3 : 0), -45 + i * 17)
    c.transform(1 - i * 0.036, 0, -0.15, 1, 0, 0)
    plate(c, blue, 'M0 1 L8 -7 34 -8 42 -3 42 7 36 12 13 12 3 8Z', 4)
    plate(c, steel, 'M1 1 L10 -5 37 -5 29 -1 12 -1 6 4Z')
    plate(c, gold, 'M3 1 L10 -6 19 -6 15 5 18 9 7 7Z')
    plate(c, sun, 'M6 0 L11 -5 17 -5 11 -2Z M35 -6 L40 -3 39 5 36 6Z')
    plate(c, night, 'M17 5 L30 -1 35 0 28 1 23 6 34 4 36 8 19 10Z')
    c.restore()
  }
  plate(c, hot, 'M164 -45 L173 -49 188 -51 173 -47 170 -38Z')
  plate(c, ink, 'M159 -34 L168 -40 160 -32Z M158 -30 L165 -34 157 -27Z M154 -23 L164 -31 154 -21Z')
  plate(c, electric, 'M165 -29 L184 -47 177 -35 170 -18 177 1 181 11 166 0Z M191 -52 L213 -55 220 -51Z')
}

function spark(c: Ctx, t: number, rush: boolean, charged: boolean) {
  const power = rush || charged
  const size = (rush ? 111 : charged ? 95 : 58) + Math.sin(t * 19) * 5
  const shine = c.createRadialGradient(215, -14, 2, 215, -14, size)
  shine.addColorStop(0, power ? '#1bffffc5' : '#4affff63')
  shine.addColorStop(1, '#0376ff00')
  c.fillStyle = shine
  c.fillRect(212 - size, -15 - size, 2 * size + 4, 2 * size + 4)
  const pulse = Math.floor(t * 13)
  for (const side of [-1, 1]) {
    const phase = pulse * 7.2 + side * 3
    const extent = (rush ? 262 : charged ? 167 : 91) + 12 * Math.sin(phase)
    c.beginPath()
    c.moveTo(230, -14)
    for (let i = 1; i < 9; i++) {
      const l = i / 8
      const x = 230 - l * extent + (i % 2 === 0 ? 6 : -4)
      // Keep the upper fork on the arm as the arc stretches back during a rush.
      const width = side < 0 ? Math.min(1, 0.27 + Math.max(0, x - 118) / 52) : 1
      const y = -16 + side * width * (21 + 36 * Math.sin(l * 2.9) + Math.sin(phase + i * 2.56) * 13)
      c.lineTo(x, y)
      if (i === 4 && power) {
        c.lineTo(x + 2, y - 16 * side)
        c.lineTo(x - 24, y - 11 * side)
        c.lineTo(x - 61, y - 32 * side)
        c.moveTo(x, y)
      }
    }
    c.lineWidth = power ? 10 : 6
    c.strokeStyle = '#00dfff'
    c.stroke()
    c.lineWidth = power ? 5 : 3
    c.strokeStyle = hot
    c.stroke()
  }
  if (!charged) return
  c.save()
  c.translate(180, -16)
  c.rotate(t * 1.75)
  for (let i = 0; i < 6; i++) {
    c.rotate(Math.PI / 3)
    c.save()
    const s = 0.66 + 0.32 * Math.sin(t * 10 + i * 3.5)
    c.translate(79 + 8 * s, 0)
    c.rotate(-t * 1.75)
    c.scale(s, s)
    plate(c, gold, 'M-19 0 L-5 -4 0 -24 5 -4 19 0 5 4 0 24 -5 4Z')
    plate(c, hot, 'M-10 0 L-2 -2 0 -14 2 -2 10 0 2 2 0 14 -2 2Z')
    c.restore()
  }
  c.restore()
}

export function drawHero(c: Ctx, t: number, tilt: number, rushing: boolean, charged: boolean) {
  c.save()
  c.scale(0.25, 0.25)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  scarf(c, t, tilt, rushing, true)
  legs(c, t, tilt, rushing)
  body(c, t, tilt)
  scarf(c, t, tilt, rushing, false)
  collar(c)
  head(c, t, tilt, rushing, charged)
  arm(c)
  knuckles(c)
  spark(c, t, rushing, charged)
  c.restore()
}
