// The silhouettes do part of the teaching. The scout is a dart, the gunner
// has an open muzzle and the brute has a solid ram. The Engine's circular
// reactor repeats the gunner's warning just before it fires.
export type FoeKind = 'scout' | 'gunner' | 'brute' | 'boss'

const ink = '#100b24'
const steel = '#373054'
const lilac = '#c4b5ff'
const purple = '#7956ca'
const violet = '#4b307a'
const pink = '#ff2275'
const red = '#b9094c'
const orange = '#ff7b28'
const lemon = '#ffe152'
const hot = '#fff6bd'
const tau = 2 * Math.PI

// Only constant paths go through this cache. All animation happens by
// transforming the articulated pieces, keeping the number of paths bounded.
const paths = new Map<string, Path2D>()

function brushes(c: CanvasRenderingContext2D, hit: boolean) {
  function path(d: string, paint: string, width = 0, rim = 0) {
    let p = paths.get(d)
    if (!p) {
      p = new Path2D(d)
      paths.set(d, p)
    }
    if (rim) {
      c.strokeStyle = hit ? '#ffeae0' : '#ff679a'
      c.lineWidth = width + rim * 2
      c.stroke(p)
      c.strokeStyle = ink
    }
    c.fillStyle = hit && width ? '#fff5e0' : paint
    c.fill(p)
    if (width) {
      c.lineWidth = width
      c.stroke(p)
    }
  }

  function disc(x: number, y: number, r: number, paint: string, width = 0) {
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    c.fillStyle = hit && width ? '#fff5e0' : paint
    c.fill()
    if (width) {
      c.lineWidth = width
      c.stroke()
    }
  }

  function glow(x: number, y: number, r: number, color: string) {
    const light = c.createRadialGradient(x, y, 0, x, y, r)
    light.addColorStop(0, color)
    light.addColorStop(1, color + '00')
    c.fillStyle = light
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }

  function flare(x: number, y: number, size: number) {
    c.save()
    c.translate(x, y)
    c.scale(size, size)
    path('M-2 0L-.2 -.14L0 -1L.16 -.14L2 0L.16 .14L0 1L-.2 .14Z', '#fffef3')
    c.restore()
  }

  return { c, path, disc, glow, flare }
}
type Brushes = ReturnType<typeof brushes>

function scout(p: Brushes, t: number, attack: number) {
  const { c, path, disc, glow, flare } = p
  const flap = Math.sin(t * 12)
  const pulse = 0.92 + 0.08 * Math.sin(t * 44)

  // Jet, engine block and hinged flight fins.
  c.save()
  c.scale(pulse + attack * 0.4, 1)
  path('M9 -7L40 -3L30 0L53 2L9 6Z', pink)
  path('M11 -4L34 0L11 4Z', hot)
  c.restore()
  path('M-7 -9L19 -8L26 -4V5L20 9L-6 8Z', steel, 2.8, 1)
  path('M22 -4L26 -3V3L22 4Z', orange)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(1, side)
    c.rotate(0.085 * flap)
    path('M-8 -7L7 -17L34 -22L18 -10L24 -8L6 -3Z', violet, 2.6, 1.1)
    path('M2 -12L9 -16L29 -20L17 -15Z', lilac)
    path('M4 -8L29 -18L15 -9Z', pink)
    c.restore()
  }
  // Helmet and forward-swept jaw.
  path('M-33 -4L-16 -14L3 -15L17 -7L11 5L-6 13L-23 11L-28 5Z', ink, 2.6, 1)
  path('M-32 -5L-16 -14L7 -15L-2 -10L13 -9L-5 -5L-22 1Z', purple, 1.8)
  path('M-30 -5L-15 -13L4 -14L-12 -11Z', lilac)
  path('M-24 -4L-8 -8L-19 -2Z', violet)
  path('M-10 -9L-6 -12L-8 -9ZM-7 -9L-3 -12L-5 -9ZM-4 -9L0 -12L-2 -9Z', ink)
  path('M-27 5L-13 8L10 1L-4 13L-23 11Z', violet, 1.8)
  path('M-26 6L-16 8L-10 8L-19 10L-23 9Z', lilac)
  path('M-8 9L8 3L-4 10Z', pink)
  path('M6 -6L16 -7L11 3L0 5Z', steel, 1.7)
  disc(8, -1, 3.6, pink, 1.6)
  disc(8, -1, 1.4, hot)
  glow(-16, 2, 10 + attack * 7, pink)
  path('M-26 0Q-20 12 -3 -4L-20 2Z', pink)
  path('M-24 2L-20 3L-9 0Q-21 9 -24 2', hot)
  if (attack > 0.3) flare(-20, 4, 5 * attack)
}

function gunner(p: Brushes, t: number, attack: number) {
  const { c, path, disc, glow, flare } = p
  const flex = Math.sin(6 * t)
  const charge = attack * attack
  // Rear burner.
  path('M-5 -19L22 -14L31 -7V8L22 15L-4 19Z', steel, 3, 1)
  path('M27 -6L38 -3L33 0L44 1L27 6Z', pink)
  path('M27 -4L37 0L27 3Z', hot)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(1, side)
    // The pincers open to expose the barrel at full charge.
    c.rotate(0.04 * flex + 0.12 * attack)
    path('M-21 -9L-30 -22L-16 -30L12 -26L30 -28L36 -23L17 -7Z', violet, 3, 1.1)
    path('M-26 -21L-16 -29L13 -25L28 -27L17 -22L-3 -23Z', lilac)
    path('M-24 -20L-11 -25L9 -22L-3 -16Z', purple)
    path('M22 -23L32 -24L18 -13L21 -20L6 -18Z', pink)
    path('M-33 -22L-27 -17L-10 -17L-18 -9L-29 -11Z', pink, 2.5)
    path('M-30 -19L-24 -15L-16 -16L-19 -14L-26 -14Z', hot)
    c.restore()
  }
  // Trunnion, segmented rim and ejector vents.
  disc(3, 0, 20, ink, 2.4)
  disc(3, 0, 17, purple, 2)
  c.save()
  c.translate(3, 0)
  c.rotate(t * 0.7 + charge * 2)
  for (let i = 0; i < 6; i++) {
    path('M-6 -15L-4 -18L5 -18L7 -14L1 -16Z', lilac)
    path('M-5 -14L-4 -11L5 -12L9 -17L6 -11L-4 -8Z', ink)
    c.rotate(tau / 6)
  }
  c.restore()
  disc(3, 0, 10, red, 2)
  disc(3, 0, 7, orange)
  path('M5 -7L3 -1L8 -2L-1 8L1 2L-3 3Z', hot)
  c.save()
  c.translate(-charge * 5, 0)
  path('M-32 -10L-13 -13L-6 -8V9L-13 12L-32 10Z', steel, 2.5)
  path('M-28 -7L-13 -11L-8 -8L-22 -6Z', lilac)
  path('M-28 7L-13 6L-8 8L-13 10Z', purple)
  path('M-23 -2L-18 -3V3L-23 3ZM-15 -3L-11 -4V4L-15 4Z', pink)
  path('M-37 -6L-32 -12L-24 -10V10L-32 12L-37 7Z', violet, 2.5, 1)
  path('M-35 -5L-31 -9L-29 -6V6L-31 9L-35 5Z', pink)
  glow(-33, 0, 9 + charge * 20, pink)
  disc(-33, 0, 2.3 + charge * 5, hot)
  if (attack > 0.2) flare(-32, 0, 11 * attack)
  c.restore()
}

function brute(p: Brushes, t: number, attack: number) {
  const { c, path, disc, glow, flare } = p

  // Heavy twin engines with independent turbines.
  for (const side of [-1, 1]) {
    c.save()
    c.scale(1, side)
    c.translate(14, 18 + Math.sin(5 * t) * 1.25)
    path('M-20 -14L26 -11L34 -4V7L26 16H-13Z', steel, 3, 1)
    path('M26 -10L32 -5V7L26 13L22 8V-6Z', ink)
    path('M30 -6L41 -3L36 0L49 1L31 7Z', pink)
    path('M30 -4L39 0L30 4Z', hot)
    path('M9 8L19 -1L23 12L10 20L-8 17Z', violet, 2.8, 1)
    path('M16 6L21 11L10 16L6 15Z', pink)
    c.restore()
  }

  // Helmet and exposed jaw. A solid forward spike makes the ram readable.
  path('M-42 15L-39 -18L-22 -35L9 -38L25 -24L20 26L-2 38H-32L-43 27Z', ink, 3, 1)
  path('M-40 -18L-23 -36L12 -39L20 -27L5 -10L-27 -4L-43 -8Z', orange, 3, 1)
  path('M-39 -18L-22 -34L9 -37L-6 -31L-18 -31Z', hot)
  path('M-28 -26L-7 -29L-17 -10L-31 -7L-38 -15Z', lemon)
  path('M-4 -28L7 -34L-3 -14L-14 -10Z', red)
  path('M-22 -18L-34 -8L-53 -33L-37 -26Z', steel, 2.8, 1)
  path('M-36 -13L-50 -30L-38 -24L-32 -17Z', lilac)
  path('M-39 10L-27 14L-12 9L-6 25L-18 37L-35 34L-45 24Z', purple, 3, 1)
  path('M-38 12L-28 16L-17 12L-19 18L-31 21L-40 17Z', lilac)
  path('M-42 21L-32 24L-32 30L-43 24ZM-29 24L-25 23L-25 31H-29ZM-22 22L-16 20L-19 30L-22 31Z', ink)
  path('M-44 9L-51 2L-38 2L-27 13L-35 15Z', orange, 2, 1)
  glow(-24, 1, 14 + attack * 12, red)
  path('M-40 -5L-29 -1L-5 -7L-11 3L-27 9Z', pink)
  path('M-36 -2L-27 2L-9 -4L-24 6L-30 5Z', hot)
  flare(-23, 3, 3 + 8 * attack)

  c.save()
  c.translate(-attack * 5, Math.sin(t * 5) * 1.6)
  // Shielded shoulder and hazard stripes.
  path('M-8 -12L14 -30L38 -23L44 4L26 27L-2 27L-13 11Z', red, 3.5, 1)
  path('M-9 -14L9 -33L37 -25L41 -10L21 7L-6 3Z', orange, 3, 1)
  path('M-7 -14L10 -31L32 -25L9 -25Z', hot)
  path('M-5 -9L10 -24L32 -22L28 -16L13 -6Z', lemon)
  path('M-5 -11L14 -30L7 -20ZM1 -10L19 -28L13 -19Z', orange)
  path('M17 2L31 -18L36 -14L26 -1ZM-2 -3L6 -11L19 -14L10 0Z', ink)
  disc(6, 14, 14, steel, 3)
  disc(6, 14, 9, ink, 1)
  disc(6, 14, 6, pink)
  disc(6, 14, 3, hot)
  path('M22 9L40 -4L37 6L23 20Z', ink)
  path('M25 10L36 1L32 9L26 14Z', orange)
  c.restore()
}

type Alloy = { shadow: string; mid: string; edge: string; light: string; beam: string }
const cold: Alloy = { shadow: '#382359', mid: purple, edge: lilac, light: pink, beam: '#ff9545' }
const molten: Alloy = {
  shadow: '#790e3d',
  mid: '#ec314e',
  edge: '#ffb141',
  light: '#ff6c06',
  beam: lemon,
}

function wing(p: Brushes, a: Alloy, t: number, attack: number) {
  const { c, path, disc } = p
  // Three swept vanes fan out from a common shoulder joint.
  c.save()
  c.translate(44, -3)
  c.scale(0.77, 1)
  for (let i = 0; i < 3; i++) {
    c.save()
    c.rotate(0.18 + i * 0.4 + (i - 1) * (0.028 * Math.sin(t * 3.5) + attack * 0.085))
    c.scale(i === 1 ? 0.95 : 1, 1.13 - 0.08 * i)
    path('M-12 18L3 -12L17 -22L47 -89L59 -62L46 -14L24 13L3 25Z', a.shadow, 4, 1.3)
    path('M-3 13L11 -13L21 -21L46 -79L46 -52L28 -14Z', a.mid)
    path('M14 -15L22 -24L46 -78L35 -40L24 -20Z', a.edge)
    path('M26 3L45 -42L49 -67L54 -58L43 -17Z', ink)
    path('M33 -12L49 -58L50 -45L43 -24Z', a.light)
    path('M16 11L32 -13L25 2Z', a.light)
    c.restore()
  }
  disc(0, 0, 20, steel, 3)
  disc(0, 0, 12, a.light, 3)
  c.restore()
}

function mantle(p: Brushes, a: Alloy, t: number, attack: number) {
  const { c, path, disc } = p
  c.save()
  c.translate(2 * Math.sin(t * 4) + attack * 4, 0)
  // Downward thrust, articulated outer casing and a barbed forearm.
  path('M36 45L55 48L67 117L52 91L55 106Z', a.light)
  path('M45 46L53 48L60 89Z', hot)
  path('M48 -21L78 -4L67 43L43 69L20 29Z', steel, 4)
  path('M42 13L57 42L42 58L28 26Z', a.shadow, 2)
  path('M69 25L87 38L90 56L71 87L67 64L50 86L44 54Z', a.shadow, 4, 1.3)
  path('M67 33L83 41L86 55L73 75L77 52L61 42Z', a.mid)
  path('M48 54L59 45L66 49L53 70L57 55Z', a.light)
  path('M70 37L82 43L84 54L78 48Z', a.edge)
  path('M27 -30L63 -51L97 -37L105 -12L94 10L68 30L42 15Z', a.shadow, 4.5)
  path('M39 -30L64 -48L94 -35L99 -20L73 -31L57 -14L50 5Z', a.mid)
  path('M48 -32L64 -47L92 -35L65 -39Z', a.edge)
  path('M55 -10L72 -27L101 -15L86 13L65 24Z', ink)
  path('M66 -2L74 -22L91 -16L79 -15L70 8Z', a.light)
  path('M80 9L88 -11L97 -13L87 6L75 15Z', a.light)
  path('M60 -33L65 -39L63 -33ZM66 -31L71 -37L69 -31ZM72 -29L77 -35L75 -29Z', ink)
  path('M59 1L67 19L60 13Z', a.edge)
  disc(51, -24, 4, steel, 2)
  disc(51, -24, 1.8, a.edge)
  c.restore()
}

function mask(p: Brushes, a: Alloy, t: number, attack: number) {
  const { c, path, glow } = p
  c.save()
  c.translate(-5, -47 + Math.sin(t * 3) * 1.6 - attack * 4)
  path('M-43 18L-46 -22L-27 -40L0 -50L27 -40L46 -22L43 18L17 47H-17Z', ink, 4)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    // Gold horns with dark inner curvature.
    path('M27 -24Q57 -39 69 -79Q78 -28 35 -4Z', orange, 4, 1.3)
    path('M32 -24Q59 -39 68 -73Q70 -38 43 -22Z', lemon)
    path('M44 -31L60 -50L66 -64L61 -47Z', hot)
    path('M43 -15L53 -26L47 -16L60 -30L45 -14L35 -10Z', red)
    // Connecting the brow to the horn base.
    path('M1 -20L17 -38L28 -25L50 -32L39 -12L9 1Z', a.mid, 3.5)
    path('M17 -35L24 -21L46 -29L33 -20L14 -13Z', a.edge)
    path('M43 -17L53 -25L49 5L55 3L35 30L28 12Z', a.shadow, 3)
    path('M47 -13L42 5L47 6L36 17L40 3Z', a.mid)
    path('M51 11L47 31L27 39L38 24Z', a.light, 2.5)
    // The eyes sit in deep recesses so the hot center survives at 1x.
    glow(20, 2, 18, a.light)
    path('M5 6L37 -10L28 6L14 12Z', a.light)
    path('M10 5L32 -5L24 5L16 7Z', hot)
    path('M5 13L27 9L24 17L14 15L8 21Z', a.mid)
    path('M26 13L34 3L31 19L11 28L9 23Z', a.shadow)
    path('M28 19L34 10L31 23L13 29Z', a.edge)
    // Tusk and two small fangs.
    path('M16 25L31 20L22 42Z', hot, 2)
    path('M5 25L14 26L10 34ZM10 40L15 33L20 38Z', a.edge)
    path('M11 41L30 33L21 46L8 51Z', a.mid, 2)
    c.restore()
  }
  path('M-16 -24L0 -58L16 -24L0 -6Z', a.shadow, 3)
  path('M-11 -24L0 -50L0 -11Z', a.mid)
  path('M-6 -25L0 -41L6 -25L0 -17Z', a.light)
  path('M-2 -25L0 -36L2 -25L0 -22Z', hot)
  path('M0 -5L9 14L0 22L-9 14Z', a.shadow, 2)
  path('M-6 13L0 1L0 18Z', a.edge)
  path('M-11 40L0 36L11 40L0 51Z', a.shadow, 2)
  path('M-5 41L0 40L5 41L0 47Z', a.light)
  c.restore()
}

function reactor(p: Brushes, a: Alloy, t: number, attack: number, rage: boolean) {
  const { c, path, disc, glow, flare } = p
  c.save()
  c.translate(0, 38)
  const pulse = Math.sin(t * (rage ? 14 : 7))
  disc(0, 0, 43, ink, 3)
  c.save()
  c.rotate(t * (rage ? 1.5 : 0.6) + attack * 1.3)
  for (let i = 0; i < 8; i++) {
    path('M-11 -30L-13 -41L-2 -47L12 -41L11 -33Z', a.mid, 2.8)
    path('M-10 -39L-2 -45L9 -41L0 -40Z', a.edge)
    path('M-7 -37L7 -36L5 -33L-9 -34Z', a.light)
    c.rotate(tau / 8)
  }
  c.restore()
  disc(0, 0, 29, a.shadow, 2)
  glow(0, 0, 42 + attack * 27, a.light)
  // Closing iris and white-hot pre-shot flare.
  c.save()
  c.rotate(-t - attack * 1.2)
  for (let i = 0; i < 5; i++) {
    path('M-19 -18L-2 -29L12 -25L-3 -23L-15 -12Z', a.beam)
    c.rotate(tau / 5)
  }
  c.restore()
  disc(0, 0, 21 + 2 * pulse + attack * 5, a.light)
  disc(0, 0, 15 + attack * 8, a.beam)
  disc(0, 0, 9 + pulse + attack * 11, hot)
  flare(0, 0, 13 + pulse + attack * 30)
  c.restore()
}

function engine(p: Brushes, t: number, attack: number, rage: boolean) {
  const { c, path, glow } = p
  const a = rage ? molten : cold
  glow(0, 0, 134, a.light)
  path('M-74 -25L0 -53L74 -25L52 53L20 92L0 116L-20 92L-52 53Z', ink, 4, 1.3)
  path('M-25 67L0 82L25 67L0 109Z', a.mid, 3)
  path('M-16 76L0 91L16 76L0 100Z', a.light)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    wing(p, a, t, attack)
    path('M16 69L42 46L58 66L21 111L25 91L9 102Z', a.shadow, 4, 1.3)
    path('M22 71L43 52L53 65L29 90L36 73L22 83Z', a.mid)
    path('M39 68L50 62L35 80Z', a.edge)
    path('M25 85L21 93L13 96Z', a.light)
    mantle(p, a, t, attack)
    c.restore()
  }
  reactor(p, a, t, attack, rage)
  mask(p, a, t, attack)
}

export function drawFoe(
  ctx: CanvasRenderingContext2D,
  kind: FoeKind,
  t: number,
  attack: number,
  hit: boolean,
  rage: boolean,
) {
  ctx.save()
  ctx.strokeStyle = ink
  ctx.lineJoin = 'round'
  const p = brushes(ctx, hit)
  switch (kind) {
    case 'scout':
      scout(p, t, attack)
      break
    case 'gunner':
      gunner(p, t, attack)
      break
    case 'brute':
      brute(p, t, attack)
      break
    case 'boss':
      engine(p, t, attack, rage)
      break
  }
  ctx.restore()
}
