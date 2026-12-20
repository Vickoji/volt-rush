import * as T from 'three'
import { angle, delta, dist, paints, type Campaign } from './campaign'
import { createCity } from './city'
import { makeCar, animateCar } from './vehicles'
import { makePerson, animatePerson } from './people'
import { allowed, type Pose } from './motion'
import { RoadFX } from './roadFX'

const lowMotion = matchMedia('(prefers-reduced-motion: reduce)')
const colors = [0x00bcc0, 0xebefe7, 0x4370e4, 0x882648, 0xff7341, 0x364164, 0xcecee1]
function sunset() {
  const canvas = document.createElement('canvas')
  canvas.width = 3072
  canvas.height = 1024
  const c = canvas.getContext('2d')!
  const sky = c.createLinearGradient(0, 0, 0, 530)
  ;['#151333', '#191843', '#24255f', '#483f90', '#946ca9', '#e79297', '#ffbc82'].forEach((k, i) =>
    sky.addColorStop([0, 0.26, 0.48, 0.67, 0.8, 0.91, 1][i], k),
  )
  c.fillStyle = sky
  c.fillRect(0, 0, 3072, 1024)
  let seed = 77
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let n = 0; n < 960; n++) {
    c.fillStyle = 'rgba(255,255,239,' + rand() * 0.8 + ')'
    c.fillRect(rand() * 3072, rand() * 375, 1.5, 1.5)
  }
  for (let i = 0; i < 95; i++) {
    const x = rand() * 3072,
      y = rand() * 150 + 300
    c.fillStyle = i % 2 ? '#f285981b' : '#3b296814'
    for (let j = 0; j < 12; j++) {
      c.beginPath()
      c.ellipse(
        x + rand() * 148,
        y + rand() * 9,
        rand() * 58 + 10,
        rand() * 4 + 1,
        -0.022,
        0,
        2 * Math.PI,
      )
      c.fill()
    }
  }
  const glow = c.createRadialGradient(758, 449, 15, 758, 449, 275)
  glow.addColorStop(0, '#fffbac')
  glow.addColorStop(0.18, '#ff9246aa')
  glow.addColorStop(1, '#ff806000')
  c.fillStyle = glow
  c.fillRect(0, 0, 3072, 1024)
  c.scale(1.5, 1)
  c.fillStyle = '#fff8cf'
  c.beginPath()
  c.arc(758 / 1.5, 449, 19, 0, 2 * Math.PI)
  c.fill()
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return new T.Mesh(
    new T.SphereGeometry(270, 48, 32),
    new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false, depthWrite: false }),
  )
}
function arrowLane() {
  // Chevrons lie just above the street. Only the first few metres of the route are marked.
  const mesh = new T.BufferGeometry()
  const vertices = [
    -1, 0, 0.6, 0, 0, -0.5, 0, 0, -1.1, -1, 0, 0.6, 0, 0, -1.1, -1, 0, 0, 1, 0, 0.6, 0, 0, -0.5, 0, 0,
    -1.1, 1, 0, 0.6, 0, 0, -1.1, 1, 0, 0,
  ]
  mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  const markers = new T.InstancedMesh(
    mesh,
    new T.MeshBasicMaterial({
      color: 0xffda62,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    15,
  )
  markers.frustumCulled = false
  return markers
}
export class World {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(60, 1, 0.06, 278)
  private renderer: T.WebGLRenderer
  private sky = sunset()
  private auto = makeCar('hero')
  private paint = 0
  private hero = makePerson('volt')
  private courier = makeCar('courier')
  private contacts = { mira: makePerson('mira'), ren: makePerson('ren'), vale: makePerson('vale') }
  private patrols = [makeCar('patrol'), makeCar('patrol'), makeCar('patrol')]
  private locals = Array.from({ length: 10 }, (_, i) => makePerson('local', i + 3))
  private traffic = Array.from({ length: 28 }, (_, i) => makeCar('traffic', colors[i % colors.length]))
  private ring = new T.Mesh(
    new T.RingGeometry(0.92, 1, 48),
    new T.MeshBasicMaterial({ color: 0xffde5d, side: T.DoubleSide }),
  )
  private light = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 36, 1, true),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.22,
      side: T.DoubleSide,
      depthWrite: false,
      color: 0xffcf40,
    }),
  )
  private pointer = new T.Mesh(
    new T.OctahedronGeometry(0.37),
    new T.MeshStandardMaterial({ color: 0xffda51, roughness: 0.4, emissive: 0x85510e }),
  )
  private arrows = arrowLane()
  private fx: RoadFX
  private facing = 0
  private factor = 1
  private lastDrive = false
  private frames = 0
  private elapsed = 0
  view: 0 | 1 | 2 = 0
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    const gl = this.renderer.getContext()
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    if (debug && /swiftshader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))
      this.factor = 0.68
    const sun = new T.DirectionalLight(0xffdbad, 2)
    sun.position.set(25, 45, 32)
    this.scene.fog = new T.Fog(0xf4abb2, 42, 250)
    this.sky.renderOrder = -1
    this.scene.add(
      sun,
      new T.HemisphereLight(0xffeeff, 0x70669c, 1.8),
      this.sky,
      this.hero,
      this.auto,
      this.courier,
      ...this.locals,
      ...Object.values(this.contacts),
      ...this.patrols,
      ...this.traffic,
      this.ring,
      this.light,
      this.pointer,
      this.arrows,
    )
    this.ring.rotation.x = -Math.PI / 2
    createCity(this.scene)
    this.fx = new RoadFX(this.scene)
    this.resize()
  }
  resize() {
    const w = innerWidth,
      h = Math.max(1, innerHeight)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(
      Math.min(2, devicePixelRatio, Math.sqrt(1800000 / (w * h))) * this.factor,
    )
    this.renderer.setSize(w, h, false)
  }
  private gps(g: Campaign) {
    const t = g.target
    this.ring.visible = this.light.visible =
      !!t && g.stage !== 2 && t !== g.car && dist(t, g.actor) < 195
    this.pointer.visible = !!t && dist(t, g.actor) < 192
    if (t) {
      const radius = g.stage === 6 ? 2.5 : 7.5
      this.ring.scale.setScalar(radius)
      this.ring.position.set(t.x, 0.045, t.z)
      this.light.scale.set(radius, 1, radius)
      this.light.position.set(t.x, 0.55, t.z)
      this.pointer.position.set(t.x, (t === g.car ? 2.55 : 3.3) + Math.sin(g.time * 3) * 0.16, t.z)
      this.pointer.rotation.y = g.time * 2
      this.pointer.scale.setScalar(Math.min(5, 1 + dist(g.actor, t) * 0.035))
      this.pointer.material.color.setHex(g.stage === 2 ? 0xff441a : 0xffdb42)
    }
    this.arrows.count = 0
    if (!t || dist(t, g.actor) < 9) return
    const path = g.path
    let gap = g.driving ? 7 : 2
    const obj = new T.Object3D()
    obj.scale.setScalar(g.driving ? 1.1 : 0.5)
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      const len = dist(a, b)
      obj.rotation.y = -angle(a, b)
      while (gap < len && this.arrows.count < 15) {
        obj.position.set(a.x + ((b.x - a.x) * gap) / len, 0.047, a.z + ((b.z - a.z) * gap) / len)
        obj.updateMatrix()
        this.arrows.setMatrixAt(this.arrows.count++, obj.matrix)
        gap += g.driving ? 6 : 3
      }
      gap -= len
    }
    this.arrows.instanceMatrix.needsUpdate = true
  }
  render(g: Campaign, dt: number, brake: boolean) {
    const a = g.actor,
      c = g.car,
      time = g.time
    const position = (obj: T.Group, p: Pose) => {
      obj.position.set(p.x, 0.025, p.z)
      obj.rotation.set(0, -p.yaw, 0, 'YXZ')
    }
    if (g.paint !== this.paint) {
      this.scene.remove(this.auto)
      this.paint = g.paint
      this.auto = makeCar('hero', paints[g.paint].color)
      this.scene.add(this.auto)
    }
    position(this.auto, c)
    this.auto.rotation.x = c.pitch * 0.54
    this.auto.rotation.z = c.roll * 0.65
    animateCar(this.auto, time, c.speed, c.steering, c.boost, brake)
    this.hero.visible = !g.driving
    if (!g.driving) {
      position(this.hero, g.foot)
      animatePerson(this.hero, time, Math.abs(g.foot.speed))
    }
    for (const contact of Object.values(this.contacts)) contact.visible = false
    if (g.cast && dist(g.npc, a) < 95) {
      const m = this.contacts[g.cast]
      m.visible = true
      position(m, { ...g.npc, yaw: angle(g.npc, a) })
      animatePerson(m, time, 0)
    }
    this.courier.visible = g.stage === 2
    if (this.courier.visible) position(this.courier, g.van)
    this.traffic.forEach((m, i) => {
      const o = g.streets.cars[i]
      m.visible = !!o && dist(o, a) < 160
      if (m.visible) position(m, o)
    })
    this.patrols.forEach((m, i) => {
      const cop = g.streets.patrols[i]
      m.visible = !!cop
      if (cop) {
        position(m, cop)
        animateCar(m, time, cop.speed, 0, false, false)
      }
    })
    let index = 0
    for (const b of g.streets.walkers) {
      if (dist(b, a) > 80 || index >= this.locals.length) continue
      const m = this.locals[index++]
      m.visible = true
      position(m, b)
      animatePerson(m, time, b.speed)
    }
    for (; index < this.locals.length; index++) this.locals[index].visible = false
    this.fx.update(g, dt)
    this.gps(g)
    // Follow the chassis, smoothing yaw changes but not the driver's forward motion.
    const snap = dt === 0 || g.driving !== this.lastDrive || lowMotion.matches
    this.lastDrive = g.driving
    this.facing += delta(a.yaw - this.facing) * (snap ? 1 : 1 - Math.exp(-dt * 11))
    const reverse = this.view === 2
    const wide = this.view === 1
    const portrait = this.camera.aspect < 0.85
    const head = this.facing + (reverse ? Math.PI : 0)
    const fx = Math.sin(head),
      fz = -Math.cos(head)
    const velocity = Math.abs(a.speed)
    let pull =
      (g.driving ? (wide ? 12 : 8.25) + (lowMotion.matches ? 0 : velocity * 0.024) : wide ? 6 : 3.55) +
      (portrait ? 1 : 0)
    const normal = pull
    while (pull > 1 && !allowed(a.x - fx * pull, a.z - fz * pull, -3)) pull -= 0.25
    const rise = (g.driving ? (wide ? 6 : 3.56) : wide ? 3.4 : 2.16) + (normal - pull) * 0.15
    const look = g.driving ? 6 : 3.5
    const shake = g.hit * (lowMotion.matches ? 0 : 0.1)
    this.camera.position.set(
      a.x - fx * pull + shake * Math.sin(55 * time),
      rise + shake * Math.cos(80 * time),
      a.z - fz * pull,
    )
    this.camera.lookAt(a.x + fx * look, g.driving ? (wide ? 0.2 : 1) : 0.68, a.z + fz * look)
    this.camera.fov = (portrait ? 73 : 57) + (lowMotion.matches ? 0 : Math.min(9, velocity * 0.19))
    this.camera.updateProjectionMatrix()
    this.sky.position.copy(this.camera.position)
    this.renderer.render(this.scene, this.camera)
    if (dt > 0) {
      this.frames++
      this.elapsed += dt
      if (this.elapsed >= 2) {
        if (this.frames / this.elapsed < 22 && this.factor > 0.59) {
          this.factor = Math.max(0.58, this.factor - 0.12)
          this.resize()
        }
        this.elapsed = this.frames = 0
      }
    }
  }
}
