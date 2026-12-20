import { expect, test } from '@playwright/test'
import { Battle } from '../src/battle'

const frame = 1 / 60

function incoming(game: Battle) {
  game.shots.push({ x: game.x, y: game.y, vx: 0, vy: 0, power: 1, hostile: true })
}

test('Rush clears a lane, shields the pilot, and cannot be spammed', () => {
  const game = new Battle()
  for (let i = 0; i < 100; i++) game.step(frame)
  const target = game.foes[0]
  game.y = target.y
  incoming(game)
  game.rush()
  expect(target.hp).toBeLessThanOrEqual(0)
  expect(game.shots.some((shot) => shot.hostile)).toBe(false)
  expect(game.score).toBeGreaterThan(0)
  expect(game.energy).toBeGreaterThan(0)
  incoming(game)
  game.step(frame)
  expect(game.hp).toBe(game.maxHp)
  const remaining = game.cooldown
  game.rush()
  expect(game.cooldown).toBe(remaining)
  for (let i = 0; i < 180; i++) game.step(frame)
  expect(game.cooldown).toBe(0)
  game.rush()
  expect(game.rushing).toBeGreaterThan(0)
})

test('a Nova requires full charge and cancels bullets and the boss beam', () => {
  const game = new Battle()
  game.wave = 1
  game.phase = 'upgrade'
  game.upgrade(2)
  expect(game.energy).toBe(100)
  expect(game.boosted).toBe(true)
  // An immediate cast of the Supernova perk must hit even as the boss flies in.
  const boss = game.boss!
  const hp = boss.hp
  game.beam = { time: 1, y: game.y }
  incoming(game)
  game.burst()
  expect(game.beam).toBeUndefined()
  expect(game.shots).toHaveLength(0)
  expect(game.energy).toBeLessThan(100)
  expect(boss.hp).toBeLessThan(hp)
  const after = boss.hp
  game.burst()
  expect(boss.hp).toBe(after)
})

test('upgrade selections are single-use, restore health, and pause the action', () => {
  const game = new Battle()
  game.hp = 2
  game.phase = 'upgrade'
  game.step(frame)
  game.upgrade(-1)
  expect(game.total).toBe(0)
  expect(game.phase).toBe('upgrade')
  game.upgrade(1)
  expect(game.hp).toBe(game.maxHp)
  expect(game.maxHp).toBe(8)
  expect(game.wave).toBe(1)
  expect(game.phase).toBe('flying')
  game.upgrade(0)
  expect(game.wave).toBe(1)
  expect(game.rapid).toBe(false)
  expect(game.boss).toBeUndefined()
})

test('simultaneous hits cost one heart and defeat stops the run', () => {
  const game = new Battle()
  incoming(game)
  incoming(game)
  game.step(frame)
  expect(game.hp).toBe(game.maxHp - 1)
  game.hp = 1
  game.shield = 0
  game.drops.push({ x: game.x, y: game.y, life: 1 })
  incoming(game)
  game.step(frame)
  expect(game.hp).toBe(0)
  expect(game.phase).toBe('defeat')
  const time = game.total
  game.step(frame)
  game.rush()
  game.upgrade(1)
  expect(game.total).toBe(time)
  expect(game.rushing).toBe(0)
  expect(game.phase).toBe('defeat')
})

test('releasing a drag leaves the pilot in place', () => {
  const game = new Battle()
  game.aim = { x: game.x + 190, y: game.y + 90 }
  game.step(frame)
  game.aim = undefined
  const { x, y } = game
  game.step(frame)
  expect([game.x, game.y]).toEqual([x, y])
})

test('the boss moves smoothly when entering its second phase', () => {
  const game = new Battle()
  game.wave = 1
  game.phase = 'upgrade'
  game.upgrade(1)
  for (let i = 0; i < 240; i++) game.step(frame)
  const boss = game.boss!
  const y = boss.y
  boss.hp = boss.max / 2
  game.step(frame)
  expect(Math.abs(boss.y - y)).toBeLessThan(10)
})

for (const [width, height] of [
  [1280, 720],
  [780, 1688],
]) {
  test('a pilot can clear both waves and defeat the Null Engine at ' + width + '×' + height, () => {
    const game = new Battle()
    game.resize(width, height)
    const completed: number[] = []
    // Re-aim every ten frames by following a visible target, just like a drag.
    for (let i = 0; i < 120 * 60; i++) {
      const target = game.boss ?? game.foes.find((f) => f.x > game.x)
      if (target && target.x < game.w) {
        if (i % 10 === 0) game.aim = { x: game.w * 0.2, y: target.y }
        if (!game.cooldown && Math.abs(target.y - game.y) < target.radius + 38) game.rush()
        if (game.energy === 100) game.burst()
      }
      game.step(frame)
      if (game.phase === 'upgrade') {
        completed.push(game.wave)
        game.upgrade(0)
      } else if (game.phase !== 'flying') break
    }
    expect(completed).toEqual([0, 1])
    expect(game.split).toBe(true)
    expect(game.rapid).toBe(true)
    expect(game.longest).toBeGreaterThan(1)
    expect(game.hp).toBeGreaterThan(0)
    expect(game.phase).toBe('victory')
    expect(game.score).toBeGreaterThan(0)
  })
}

test('a finishing Nova empties the boss health bar and awards the bonus once', () => {
  const game = new Battle()
  game.wave = 1
  game.phase = 'upgrade'
  game.upgrade(2)
  const boss = game.boss!
  boss.hp = 1
  game.burst()
  expect(game.phase).toBe('victory')
  expect(boss.hp).toBe(0)
  expect(game.kills).toBe(1)
  expect(game.score).toBe(2500 + game.hp * 300)
  const score = game.score
  game.step(frame)
  game.rush()
  expect(game.score).toBe(score)
})
