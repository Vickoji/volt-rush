import './style.css'
import { Soundtrack } from './audio'
import { Battle, districts, perks } from './battle'
import { Renderer } from './renderer'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const panel = el<HTMLDialogElement>('panel')
const canvas = el<HTMLCanvasElement>('arena')
const view = new Renderer(canvas)
const soundtrack = new Soundtrack()
const keys = new Set<string>()
const pad = (n: number) => String(n).padStart(6, '0')
const key = 'volt-rush.high'
function high() {
  try {
    const n = Number(localStorage.getItem(key))
    if (Number.isSafeInteger(n) && n > 0) return n
  } catch {
    /* Scores still work in memory. */
  }
  return 0
}
let best = high()
let battle: Battle
let mode: 'menu' | 'help' | 'fight' | 'pause' | 'upgrade' | 'end' = 'menu'
let pointer: number | undefined
let sound = false
let last = 0,
  accumulated = 0,
  frame = 0
let hpMemo = ''
const guideContent = `
 <p class="brief">Survive two drone waves. Then take down the Null Engine.</p>
 <dl>
  <dt>Fly</dt><dd>Use <b>WASD</b>, the <b>arrow keys</b> or <b>drag</b> anywhere. Your gauntlet fires automatically.</dd>
  <dt>Rush</dt><dd>Press <b>Space</b> or tap <b>Rush</b> to punch through a whole row and dodge fire.</dd>
  <dt>Nova</dt><dd>Hit drones to charge up. Press <b>E</b> or tap <b>Nova</b> when full to blast the screen clear.</dd>
  <dt>Survive</dt><dd>Dodge red shots and lasers. Collect green crosses to heal. Upgrade after each wave.</dd>
 </dl>
 <p class="tip">Chain kills for up to 6× points. Press P to pause.</p>`
const icons = {
  split: 'M2 20 20 2M12 2H20V10M2 28 28 18M20 15 28 18 23 25M4 11 10 2M3 3 10 2 11 8',
  heart: 'M16 28 4 16C-4 6 10-2 16 8 22-2 36 6 28 16ZM8 15H13L15 12 18 19 20 15H24',
  rush: 'M3 6 13 16 3 26M16 6 26 16 16 26',
  rapid: 'M2 9H19M8 16H30M2 23H19',
  nova: 'M16 1 20 11 31 16 20 20 16 31 12 20 1 16 12 11ZM5 5 8 8M24 24 27 27M5 27 8 24M24 8 27 5',
}
function stopInput() {
  keys.clear()
  pointer = undefined
  if (battle) {
    battle.dx = 0
    battle.dy = 0
    battle.aim = undefined
  }
}
function soundScene() {
  soundtrack.setScene(
    mode === 'fight'
      ? battle.wave === 2
        ? 'boss'
        : 'action'
      : mode === 'menu' || mode === 'help'
        ? 'menu'
        : mode === 'end'
          ? 'end'
          : 'pause',
  )
}
function toggleSound() {
  sound = !sound
  el('sound').setAttribute('aria-pressed', String(sound))
  soundtrack.enable(sound)
  if (sound) soundtrack.play('click')
}
function setScore() {
  best = Math.max(best, high())
  el('best').textContent = pad(best)
}
function showMenu() {
  cancelAnimationFrame(frame)
  stopInput()
  mode = 'menu'
  panel.close()
  canvas.hidden = el('hud').hidden = true
  el('menu').hidden = false
  document.body.classList.remove('playing')
  setScore()
  soundScene()
  el('start').focus({ preventScroll: true })
}
function dialog(kicker: string, title: string, body: string, actions: string) {
  stopInput()
  cancelAnimationFrame(frame)
  soundScene()
  panel.dataset.mode = mode
  panel.innerHTML = `<div class="inner"><p class="kicker">${kicker}</p><h2 id="panel-title">${title}</h2>${body}<div class="dialog-buttons">${actions}</div></div>`
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  panel.querySelector('button')?.focus({ preventScroll: true })
}
const button = (action: string, text: string, primary = true) =>
  `<button class="cta ${primary ? 'primary' : 'secondary'}" data-go="${action}">${text}</button>`
function help() {
  mode = 'help'
  dialog(
    'Field manual',
    'How to play',
    guideContent,
    button('start', 'Start Game') + button('back', 'Back', false),
  )
}
function enterGame() {
  mode = 'fight'
  panel.close()
  el('menu').hidden = true
  canvas.hidden = el('hud').hidden = false
  document.body.classList.add('playing')
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  view.resize(battle)
  soundScene()
  stopInput()
  paint()
  last = performance.now()
  accumulated = 0
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(update)
}
function start() {
  battle = new Battle((cue) => soundtrack.play(cue))
  enterGame()
  soundtrack.play('start')
  el('announcement').textContent = 'Wave one. Survive the drones.'
}
function pause() {
  if (mode !== 'fight') return
  mode = 'pause'
  dialog(
    'Wave 0' + (battle.wave + 1) + ' / ' + districts[battle.wave],
    'Paused',
    '<p class="brief">Fly with WASD, arrows or drag. Use Space for Rush and E for Nova.</p>',
    button('resume', 'Resume') +
      button('restart', 'Restart', false) +
      button('menu', 'Main menu', false),
  )
}
function choose() {
  mode = 'upgrade'
  const start = battle.wave * 3
  const cards = perks
    .slice(start, start + 3)
    .map(
      (p, i) => `
  <button class="perk" data-go="${i}">
    <svg viewBox="0 0 32 32" aria-hidden="true"><path d="${icons[p.symbol as keyof typeof icons]}"/></svg>
    <span><strong>${p.name}</strong>${p.detail}</span>
    <kbd>${i + 1}</kbd>
  </button>`,
    )
    .join('')
  dialog(
    'Wave 0' + (battle.wave + 1) + ' cleared',
    'Power up!',
    `<p class="brief">Choose one upgrade. Every choice restores two health.</p><div class="cards">${cards}</div>`,
    button('menu', 'Main menu', false),
  )
  soundtrack.play('level')
}
function upgrade(index: number) {
  battle.upgrade(index)
  enterGame()
  soundtrack.play('start')
  el('announcement').textContent = districts[battle.wave]
}
function finish() {
  mode = 'end'
  const g = battle
  const win = g.phase === 'victory'
  const rank = g.score > Math.max(best, high())
  best = Math.max(g.score, best, high())
  if (rank) {
    try {
      localStorage.setItem(key, String(best))
    } catch {
      /* Private storage. */
    }
  }
  dialog(
    win ? 'The Null Engine is down' : 'Wave 0' + (g.wave + 1) + ' / ' + districts[g.wave],
    win ? 'City saved!' : 'Knocked out!',
    `<div class="final-score"><p>${rank ? 'New best!' : 'Score'}</p><strong>${pad(g.score)}</strong></div>
 <div class="stats"><div>Defeated<b>${g.kills}</b></div><div>Top combo<b>${g.longest}</b></div><div>Best<b>${pad(best)}</b></div></div>
 <p class="tip">${win ? 'You earned ' + g.hp * 300 + ' bonus points for remaining health.' : g.wave === 2 ? 'Watch the red line. Move out or Rush through the beam.' : 'Line up your shots and use Rush to escape a hit.'}</p>`,
    button('restart', win ? 'Play again' : 'Try again') + button('menu', 'Main menu', false),
  )
  soundtrack.play(win ? 'victory' : 'defeat')
}
function back() {
  if (mode === 'pause') enterGame()
  else if (mode === 'help') {
    mode = 'menu'
    panel.close()
    el('guide').focus({ preventScroll: true })
  } else if (mode === 'end') showMenu()
}
panel.addEventListener('cancel', (event) => {
  event.preventDefault()
  back()
})
panel.addEventListener('click', (event) => {
  const action = (event.target as Element).closest('button')?.dataset.go
  if (!action) return
  if (action === 'start' || action === 'restart') start()
  else if (action === 'back' || action === 'resume') back()
  else if (action === 'menu') showMenu()
  else if (mode === 'upgrade') upgrade(Number(action))
})

const health = el('health'),
  sector = el('sector'),
  score = el('score')
const progress = el('progress').querySelector('i')!
const rush = el('rush'),
  nova = el('nova')
function text(node: Element, value: string) {
  if (node.textContent !== value) node.textContent = value
}
function paint() {
  const g = battle
  view.paint(g)
  const hp = g.hp + '/' + g.maxHp
  if (hp !== hpMemo) {
    health.innerHTML = Array.from({ length: g.maxHp }, (_, i) =>
      i < g.hp ? '<i></i>' : '<i class="lost"></i>',
    ).join('')
    health.setAttribute('aria-label', 'Health ' + g.hp + ' of ' + g.maxHp)
    hpMemo = hp
  }
  el('fill').style.transform = 'scaleX(' + g.energy / 100 + ')'
  text(score, pad(g.score))
  text(sector, g.wave === 2 ? 'Null Engine' : 'Wave 0' + (g.wave + 1) + ' / 02')
  const boss = g.boss
  progress.style.transform =
    'scaleX(' +
    (g.wave === 2 ? (boss ? boss.hp / boss.max : 0) : Math.min(1, g.clock / g.duration)) +
    ')'
  progress.classList.toggle('boss', g.wave === 2)
  const ready = g.cooldown === 0,
    charged = g.energy >= 100
  rush.classList.toggle('ready', ready)
  nova.classList.toggle('ready', charged)
  rush.style.setProperty('--level', 100 - (100 * g.cooldown) / g.rushDelay + '%')
  nova.style.setProperty('--level', g.energy + '%')
  text(rush.querySelector('span')!, ready ? 'Space' : g.cooldown.toFixed(1) + 's')
  text(nova.querySelector('span')!, charged ? 'E' : Math.floor(g.energy) + '%')
}
function update(now: number) {
  if (mode !== 'fight') return
  accumulated += Math.min((now - last) / 1000, 0.1)
  last = now
  const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  battle.dx = down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA')
  battle.dy = down('ArrowDown', 'KeyS') - down('ArrowUp', 'KeyW')
  while (accumulated >= 1 / 120) {
    battle.step(1 / 120)
    accumulated -= 1 / 120
  }
  paint()
  if (battle.phase === 'upgrade') choose()
  else if (battle.phase !== 'flying') finish()
  else frame = requestAnimationFrame(update)
}

const expand = el('expand')
expand.hidden = !document.fullscreenEnabled
async function fullscreen() {
  if (!document.fullscreenEnabled) return
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
    else await document.exitFullscreen()
  } catch {
    expand.hidden = true
  }
}
document.addEventListener('fullscreenchange', () =>
  expand.setAttribute('aria-pressed', String(!!document.fullscreenElement)),
)
el('start').onclick = start
el('guide').onclick = help
el('pause').onclick = pause
el('sound').onclick = toggleSound
expand.onclick = fullscreen
rush.onclick = () => {
  if (mode === 'fight') battle.rush()
}
nova.onclick = () => {
  if (mode === 'fight') battle.burst()
}
function steer(e: PointerEvent) {
  if (mode !== 'fight' || pointer !== e.pointerId) return
  const ratio = battle.w / canvas.clientWidth
  const touch = e.pointerType !== 'mouse'
  battle.aim = { x: e.clientX * ratio, y: (e.clientY - (touch ? 46 : 0)) * ratio }
}
canvas.addEventListener('pointerdown', (e) => {
  if (pointer !== undefined || mode !== 'fight' || e.button !== 0) return
  pointer = e.pointerId
  canvas.setPointerCapture(e.pointerId)
  steer(e)
})
canvas.addEventListener('pointermove', steer)
canvas.addEventListener('lostpointercapture', (e) => {
  if (pointer === e.pointerId) {
    pointer = undefined
    battle.aim = undefined
  }
})
const movement = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
  const k = e.code
  if (e.repeat) {
    if (movement.includes(k) || k === 'Space') e.preventDefault()
    return
  }
  if (k === 'KeyM') {
    toggleSound()
    return
  }
  if (k === 'KeyF') {
    void fullscreen()
    return
  }
  if (mode === 'upgrade' && ['Digit1', 'Digit2', 'Digit3'].includes(k)) {
    upgrade(Number(k.slice(-1)) - 1)
    return
  }
  if (mode === 'menu' && k === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) {
    e.preventDefault()
    start()
    return
  }
  if (k === 'KeyP' && mode === 'pause') {
    back()
    return
  }
  if (mode !== 'fight') return
  if (k === 'KeyP' || k === 'Escape') {
    e.preventDefault()
    pause()
    return
  }
  if (movement.includes(k)) {
    e.preventDefault()
    keys.add(k)
    battle.aim = undefined
  }
  if (k === 'Space') {
    e.preventDefault()
    battle.rush()
  }
  if (k === 'KeyE') {
    e.preventDefault()
    battle.burst()
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('resize', () => {
  if (mode !== 'menu' && mode !== 'help') {
    view.resize(battle)
    paint()
  }
})
window.addEventListener('storage', setScore)
setScore()
const sparks = document.querySelector('.sparks')!
for (let n = 0; n < 39; n++) {
  const i = document.createElement('i')
  i.style.cssText =
    'left:' +
    Math.random() * 108 +
    '%;top:' +
    Math.random() * 104 +
    '%;animation-delay:-' +
    Math.random() * 7 +
    's;animation-duration:' +
    (3 + Math.random() * 4) +
    's'
  sparks.appendChild(i)
}
