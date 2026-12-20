import type { Soundtrack } from './audio'
import { Campaign, paints, chapters, dist, angle, delta, district, packs, type Save } from './campaign'
import { drawMap, mapPoint } from './map'
import { World } from './world'
import type { DriverInput } from './motion'
import './story.css'

const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const put = (selector: string, message: string) => {
  const el = find(selector)
  if (el.textContent !== message) el.textContent = message
}
const files = 'volt-rush.bay.v1'
function read(): Save | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(files) ?? 'null')
    if (
      data &&
      Number.isInteger(data.stage) &&
      data.stage >= 0 &&
      data.stage <= 8 &&
      [0, 1].includes(data.choice) &&
      Array.isArray(data.found)
    )
      return data
  } catch {
    /* No persistent storage in private mode. */
  }
}
const $bay = find('#bay'),
  film = find('#film'),
  overlay = find('#overlays'),
  drawer = find('#drawer')
const small = find<HTMLCanvasElement>('#radar')
const portraits = { Mira: '0% 0%', Volt: '100% 0%', Ren: '0% 100%', Vale: '100% 100%' }
const action = (key: string, title: string) => '<button data-action="' + key + '">' + title + '</button>'
const buttons = [
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
  'Space',
]
const padded = (n: number) => String(n).padStart(2, '0')
export const manual = `
 <p class="brief">Follow the gold route through Kairo Bay. Progress saves at each checkpoint.</p>
 <dl>
 <dt>Move</dt><dd><b>W / S</b> to move, brake or reverse. <b>A / D</b> to turn. Arrows also work.</dd>
 <dt>Action</dt><dd>Press <b>E</b> to enter, exit or talk. Slow down first. Hold <b>Shift</b> to boost or sprint, <b>Space</b> to drift.</dd>
 <dt>City</dt><dd><b>Tab</b> for map, <b>C</b> for camera, <b>R</b> to recover, <b>P</b> to pause. On touch, hold the arrows and tap the map.</dd>
 <dt>Arcade</dt><dd>Fly with arrows or drag. Shots fire automatically. Use <b>Space</b> for Rush, <b>E</b> for Nova.</dd>
 </dl>
 <p class="tip">Music M · Fullscreen F · Continue dialogue with Enter</p>`

export class Story {
  private world?: World
  private g!: Campaign
  private keys = new Set<string>()
  private touches = new Map<number, string>()
  private frame = 0
  private last = 0
  private elapsed = 0
  private lastMap = -1
  private scene = ''
  private mode: 'garage' | 'off' | 'play' | 'pause' | 'map' | 'restart' | 'fail' | 'error' = 'off'
  private save = read()
  private persistent = true
  private brakes = false
  constructor(
    private sound: Soundtrack,
    private exit: () => void,
  ) {
    find('#hold').onclick = () => this.stop()
    find('#gps').onclick = () => this.stop('map')
    find('#interact').onclick = () => this.act('use')
    find('#skip').onclick = () => this.act('skip')
    $bay.addEventListener('click', (e) => {
      const key = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action
      if (key) this.act(key)
    })
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-hold]')) {
      btn.addEventListener('pointerdown', (ev) => {
        ev.preventDefault()
        btn.setPointerCapture(ev.pointerId)
        this.touches.set(ev.pointerId, btn.dataset.hold!)
        btn.classList.add('down')
      })
      btn.addEventListener('lostpointercapture', (ev) => {
        this.touches.delete(ev.pointerId)
        btn.classList.remove('down')
      })
    }
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.blur())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.blur()
    })
    window.addEventListener('resize', () => {
      if (this.mode === 'off') return
      this.world?.resize()
      if (!this.g.lines.length) this.world?.render(this.g, 0, false)
    })
    this.menu()
  }
  private blur() {
    if (this.mode === 'play' && !this.g.lines.length) this.stop()
    this.clear()
  }
  menu() {
    const n = this.save?.stage ?? 0
    put('#story span', n === 8 ? 'Free Roam' : n > 0 ? 'Continue' : 'Story Mode')
    put('#progress-label', n === 8 ? 'Story complete' : 'Campaign')
    put('#chapter', n === 8 ? 'Kairo Bay' : padded([1, 1, 2, 3, 3, 4, 5, 5][n]) + ' / 05')
  }
  private write = (s: Save) => {
    this.save = s
    try {
      localStorage.setItem(files, JSON.stringify(s))
    } catch {
      this.persistent = false
    }
  }
  start(fresh = false) {
    this.clear()
    this.g = new Campaign(fresh ? undefined : this.save, (cue) => this.sound.play(cue), this.write)
    if (fresh) this.write(this.g.saved)
    this.lastMap = -1
    this.scene = ''
    if (this.world) {
      this.world.view = 0
      this.world.resize()
    }
    $bay.hidden = false
    document.body.classList.add('story')
    this.resume()
  }
  private close() {
    cancelAnimationFrame(this.frame)
    this.mode = 'off'
    this.clear()
    $bay.hidden = true
    document.body.classList.remove('story', 'cinema')
    this.menu()
    this.exit()
  }
  private clear() {
    this.keys.clear()
    this.touches.clear()
    for (const el of document.querySelectorAll('.down')) el.classList.remove('down')
  }
  private resume() {
    this.clear()
    this.mode = 'play'
    drawer.hidden = true
    overlay.inert = false
    this.last = performance.now()
    this.elapsed = 0
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    this.present()
  }
  private displayMap(full = false) {
    const g = this.g
    drawMap(full ? find<HTMLCanvasElement>('#atlas') : small, {
      full,
      player: g.actor,
      car: g.driving ? undefined : g.car,
      patrols: g.streets.patrols,
      target: g.target,
      courier: g.stage === 2 && g.driving,
      path: g.path,
    })
  }
  private stop(kind: 'garage' | 'pause' | 'fail' | 'restart' | 'map' | 'error' = 'pause') {
    cancelAnimationFrame(this.frame)
    this.clear()
    this.mode = kind
    const g = this.g
    this.sound.setScene('pause')
    drawer.hidden = false
    overlay.inert = true
    drawer.dataset.mode = kind
    let title = 'Paused',
      detail = g.objective
    let controls =
      action('go', 'Resume') +
      action('map', 'City map') +
      action('cam', 'Switch camera') +
      action('recover', 'Recover car') +
      action('retry', 'Retry checkpoint') +
      action('garage', 'Paint shop') +
      action('restart', 'New story')
    if (kind === 'garage') {
      title = 'Paint shop'
      detail = 'Your earnings unlock new finishes. Pick a color to equip it for free.'
      controls =
        paints
          .map(
            (paint, i) =>
              '<button data-action="paint' +
              i +
              '" ' +
              (paint.price > g.reward ? 'disabled' : '') +
              '><i style="background:#' +
              paint.color.toString(16).padStart(6, '0') +
              '"></i>' +
              paint.name +
              '<span>' +
              (g.paint === i
                ? 'Equipped'
                : g.reward >= paint.price
                  ? 'Available'
                  : '$' + paint.price.toLocaleString('en-US')) +
              '</span></button>',
          )
          .join('') + action('go', 'Back to city')
    } else if (kind === 'map') {
      title = 'Kairo Bay'
      detail = g.stage === 8 ? 'Tap a street to set your waypoint.' : g.objective
      controls = '<canvas id="atlas" width="900" height="900"></canvas>' + action('go', 'Back to city')
    } else if (kind === 'restart') {
      title = 'New story?'
      detail = 'This replaces your saved story and starts from the garage.'
      controls = action('go', 'Cancel') + action('confirm', 'Start over')
    } else if (kind === 'fail') {
      title = 'Mission failed'
      detail = g.failed
      controls = action('retry', 'Retry checkpoint')
    } else if (kind === 'error') {
      title = '3D unavailable'
      detail = 'Story mode needs WebGL 2. Turn on hardware acceleration in your browser or try Arcade.'
      controls = ''
    }
    const note =
      kind === 'pause'
        ? '<div class="infobox">WASD to move · E to interact · Shift for boost · Space to drift · Tab for map · C for camera · R to recover<br>Collect the blue cells to repair your coupe. Keep moving to evade patrols.<br><b>' +
          g.found.length +
          ' / ' +
          packs.length +
          ' cells</b> · ' +
          (this.persistent ? 'Autosave on' : 'Progress stored for this session') +
          '</div>'
        : ''
    drawer.innerHTML =
      '<section class="sheet"><small>' +
      chapters[g.chapter] +
      '</small><h2>' +
      title +
      '</h2><p>' +
      detail +
      '</p><div class="sheet-actions">' +
      controls +
      (kind === 'map' || kind === 'garage' ? '' : action('quit', 'Main menu')) +
      '</div>' +
      note +
      '</section>'
    if (kind === 'map') {
      this.displayMap(true)
      find('#atlas').onclick = (ev) => {
        if (g.stage !== 8) return
        const rect = find('#atlas').getBoundingClientRect()
        g.waypoint = mapPoint(
          (ev.clientX - rect.left) / rect.width,
          (ev.clientY - rect.top) / rect.height,
        )
        this.lastMap = -1
        this.displayMap(true)
      }
    }
    drawer.scrollTop = 0
    drawer.querySelector('button')?.focus({ preventScroll: true })
  }
  private camera() {
    if (!this.world) return
    this.world.view = this.world.view === 0 ? 1 : this.world.view === 1 ? 2 : 0
    this.g.notify(['Chase camera', 'Wide camera', 'Rear view'][this.world.view], 1.3)
  }
  private act(name: string) {
    const g = this.g
    if (name === 'garage') {
      this.stop('garage')
      return
    }
    if (name.startsWith('paint')) {
      g.respray(Number(name.slice(5)))
      g.notify(paints[g.paint].name + ' paint equipped')
      this.resume()
      return
    }
    if (name === 'quit') {
      this.close()
      return
    }
    if (name === 'go') {
      this.resume()
      return
    }
    if (name === 'map') {
      this.stop('map')
      return
    }
    if (name === 'restart') {
      this.stop('restart')
      return
    }
    if (name === 'confirm') {
      this.start(true)
      return
    }
    if (name === 'retry') {
      g.restore()
      this.lastMap = -1
      this.scene = ''
      this.resume()
      return
    }
    if (name === 'recover') {
      g.recover()
      this.resume()
      return
    }
    if (name === 'cam') {
      this.camera()
      this.resume()
      return
    }
    if (this.mode !== 'play') return
    if (g.lines.length) {
      if (name === 'skip') {
        while (g.lines.length && (g.stage !== 7 || g.lines.length > 1)) g.speak()
      } else if (name === 'next' || name === 'air' || name === 'ferry')
        g.speak(name === 'air' ? 0 : name === 'ferry' ? 1 : undefined)
      else return
      this.resume()
    } else if (name === 'use') {
      g.interact()
      this.present()
    }
  }
  key(e: KeyboardEvent) {
    const k = e.code
    if (this.mode === 'off') return
    if (this.mode !== 'play') {
      if ((k === 'Escape' || k === 'KeyP' || (k === 'Tab' && this.mode === 'map')) && !e.repeat) {
        e.preventDefault()
        if (this.mode === 'error' || this.mode === 'fail') this.close()
        else this.resume()
      }
      return
    }
    if (this.g.lines.length) {
      if (e.repeat) {
        e.preventDefault()
        return
      }
      if (k === 'Enter' || k === 'Space') {
        if (document.activeElement instanceof HTMLButtonElement && film.contains(document.activeElement))
          return
        e.preventDefault()
        this.act('next')
      } else if (k === 'Digit1' || k === 'Digit2') this.act(k === 'Digit1' ? 'air' : 'ferry')
      else if (k === 'Escape') this.close()
      return
    }
    if (buttons.includes(k)) {
      e.preventDefault()
      this.keys.add(k)
      return
    }
    if (e.repeat) return
    if (k === 'Escape' || k === 'KeyP') {
      e.preventDefault()
      this.stop()
    }
    if (k === 'Tab') {
      e.preventDefault()
      this.stop('map')
    }
    if (k === 'KeyE') this.act('use')
    if (k === 'KeyC') this.camera()
    if (k === 'KeyR') this.g.recover()
  }
  private present() {
    cancelAnimationFrame(this.frame)
    const g = this.g
    const talking = !!g.lines.length
    overlay.hidden = talking
    film.hidden = !talking
    document.body.classList.toggle('cinema', talking)
    if (talking) {
      this.clear()
      this.sound.setScene('menu')
      const [actor, sentence] = g.lines[0]
      const choice = g.stage === 7 && g.lines.length === 1
      find('#portrait').style.backgroundPosition = portraits[actor]
      put(
        '#episode',
        g.stage === 8
          ? 'Epilogue  /  ' + g.ending
          : 'Mission ' + padded(g.chapter + 1) + '  /  ' + chapters[g.chapter],
      )
      put('#cleared', g.cleared ? 'Mission passed   +$' + g.cleared.toLocaleString('en-US') : '')
      put('#line b', actor)
      put('#line p', sentence)
      find('#choices').innerHTML = choice
        ? action('air', '1   Broadcast the tape') + action('ferry', '2   Protect Ren')
        : action('next', g.lines.length > 1 ? 'Next   ›' : g.stage === 8 ? 'Free roam   ›' : 'Play   ›')
      find('#skip').hidden = choice || g.lines.length === 1
      const token = g.stage + ':' + g.lines.length
      if (token !== this.scene) film.animate([{ opacity: 0.62 }, { opacity: 1 }], { duration: 190 })
      this.scene = token
      return
    }
    if (g.failed) {
      this.stop('fail')
      return
    }
    this.refresh()
    if (!this.world) {
      put('#toast', 'Loading Kairo Bay…')
      find('#toast').hidden = false
    }
    this.frame = requestAnimationFrame(this.tick)
  }
  private input(): DriverInput {
    const held = new Set([...this.keys, ...this.touches.values()])
    const down = (a: string, b: string) => Number(held.has(a) || held.has(b))
    return {
      gas: down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'),
      steer: down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
      brake: held.has('Space'),
      boost: !!down('ShiftLeft', 'ShiftRight'),
    }
  }
  private tick = (now: number) => {
    const g = this.g
    if (this.mode !== 'play') return
    if (!this.world) {
      try {
        this.world = new World(find<HTMLCanvasElement>('#streets'))
      } catch (e) {
        console.error(e)
        this.stop('error')
        return
      }
      this.last = performance.now()
    }
    const dt = Math.max(0, Math.min(0.12, (now - this.last) / 1000))
    this.last = Math.max(now, this.last)
    this.elapsed += dt
    const input = this.input()
    this.brakes = input.brake || input.gas < 0
    while (this.elapsed >= 1 / 90) {
      g.step(1 / 90, input)
      this.elapsed -= 1 / 90
    }
    if (g.failed || g.lines.length) {
      this.present()
      return
    }
    this.world.render(g, dt, this.brakes)
    this.refresh()
    this.frame = requestAnimationFrame(this.tick)
  }
  private refresh() {
    const g = this.g,
      c = g.car
    this.sound.setScene(g.heat ? 'chase' : 'drive')
    let nearest = 200
    for (const patrol of g.streets.patrols) nearest = Math.min(dist(g.actor, patrol), nearest)
    this.sound.drive(
      g.driving ? Math.abs(c.speed) : 0,
      g.driving && c.boost,
      Math.max(0, 1 - nearest / 120),
    )
    if (g.time - this.lastMap > 0.06) {
      this.displayMap()
      this.lastMap = g.time
    }
    put(
      '#mission',
      g.stage === 8 ? 'Free roam' : '0' + (g.chapter + 1) + '   /   ' + chapters[g.chapter],
    )
    put('#task', g.objective)
    let extra = ''
    if (g.stage === 2) extra = 'Copying   ' + Math.floor(g.scan * 25) + '%'
    if (g.stage === 5) extra = 'Relays   ' + g.gate + ' / 5'
    if (g.clock > 0)
      extra +=
        (extra ? '    ·    ' : '') +
        Math.floor(Math.ceil(g.clock) / 60) +
        ':' +
        padded(Math.ceil(g.clock) % 60)
    if (g.pinned > 0.25) extra = 'Pinned!   Move within ' + Math.ceil(6 - g.pinned) + ' s'
    put('#extra', extra)
    put('#wallet strong', '$' + g.reward.toLocaleString('en-US'))
    put('#wanted', g.heat ? '★'.repeat(g.heat) : '')
    const target = g.target
    put('#location', district(g.actor))
    find('#bearing').hidden = !target || dist(g.actor, target) < 8
    if (target) {
      const path = g.path
      const next = path.find((a) => dist(g.actor, a) > 11) ?? target
      find('#bearing svg').style.transform =
        'rotate(' + delta(angle(g.actor, next) - g.actor.yaw) + 'rad)'
      put(
        '#bearing span',
        Math.round(path.reduce((n, q, i) => (i ? n + dist(path[i - 1], q) : n), 0)) + ' m',
      )
    }
    put('#toast', g.msg)
    find('#toast').hidden = g.msgTime <= 0 || !g.msg
    put('#kmh', String(Math.round(Math.abs(c.speed) * 3.6)).padStart(3, '0'))
    put('#gear', c.speed < -0.1 ? 'R' : c.speed > 0.1 ? 'D' : 'N')
    find('#boost').style.transform = 'scaleX(' + c.charge + ')'
    find('#armor').style.transform = 'scaleX(' + g.health / 100 + ')'
    find('#telemetry').hidden = !g.driving
    find('#vignette').style.opacity = String(0.85 * g.hit + 0.45 * g.flash)
    const cmd = g.action
    const btn = find<HTMLButtonElement>('#interact')
    btn.hidden = !cmd || cmd === 'Brake to exit'
    if (cmd && btn.dataset.cmd !== cmd) {
      btn.dataset.cmd = cmd
      btn.innerHTML = '<kbd>E</kbd>' + cmd
    }
    put(
      '#keytips',
      g.driving
        ? 'WASD  Drive    /    Shift  Boost    /    Space  Drift    /    Tab  Map'
        : 'WASD  Move    /    Shift  Sprint    /    Tab  Map',
    )
    put('[data-hold=ShiftLeft]', g.driving ? 'Boost' : 'Sprint')
    find('[data-hold=Space]').hidden = !g.driving
  }
}
