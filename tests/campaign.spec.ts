import { expect, test } from '@playwright/test'
import { Campaign, angle, delta, dist, gates, packs, type Save } from '../src/campaign'
import type { DriverInput } from '../src/motion'

const dt = 1 / 90
const forward = { gas: 1, steer: 0, brake: false, boost: false }
function run(game: Campaign, seconds: number, input?: DriverInput) {
  for (let i = 0; i < Math.round(seconds * 90); i++) game.step(dt, input)
}

function listen(game: Campaign, choice?: 0 | 1) {
  for (let i = game.lines.length; i > 0; i--) game.speak(choice)
  expect(game.lines).toHaveLength(0)
}

// A keyboard driver tapping W/S to match speed and A/D to line up turns.
// Both complete runs use the actual car physics, traffic, pursuit and timers.
function driveTo(game: Campaign, x: number, z: number, radius = 7) {
  const stage = game.stage
  const target = { x, z }
  for (let i = 0; i < 40 * 10 && game.stage === stage && !game.failed; i++) {
    const distance = dist(game.car, target)
    if (distance <= radius) return
    const turn = delta(angle(game.car, target) - game.car.yaw)
    const limit = Math.min(20, 5 + distance * 0.41, 5 + 20 / (1 + 12 * Math.abs(turn)))
    const error = limit - game.car.speed
    run(game, 0.1, {
      ...forward,
      gas: error > 0.1 ? 1 : error < -0.5 ? -1 : 0,
      steer: Math.abs(turn) > 0.06 ? Math.sign(turn) : 0,
    })
  }
  expect(game.failed).toBe('')
  expect(game.stage, 'The driver should reach the mission trigger').toBe(stage + 1)
}

for (const choice of [0, 1] as const) {
  test('play from the garage to the ' + (choice ? 'ferry' : 'broadcast tower'), () => {
    const saves: Save[] = []
    const game = new Campaign(undefined, undefined, (save) => saves.push(save))
    run(game, 1, forward)
    expect(game.time).toBe(0)
    listen(game)
    game.interact()
    expect(game.driving).toBe(true)
    expect(game.stage).toBe(1)
    run(game, 10, forward)
    expect(game.stage).toBe(2)
    listen(game)
    run(game, 10, forward)
    expect(game.stage).toBe(3)
    listen(game)
    driveTo(game, 176, 200)
    driveTo(game, 90, 200)
    expect(game.stage).toBe(4)
    listen(game)
    driveTo(game, 100, 226)
    expect(game.streets.patrols.length).toBeGreaterThan(0)
    driveTo(game, 100, 500)
    driveTo(game, 400, 503)
    expect(game.stage).toBe(5)
    listen(game)
    for (const gate of gates) driveTo(game, gate.x, gate.z, 14)
    expect(game.stage).toBe(6)
    listen(game)
    driveTo(game, 307, 152, 3)
    run(game, 1, { ...forward, gas: 0, brake: true })
    game.interact()
    expect(game.driving).toBe(false)
    game.interact()
    expect(game.stage).toBe(7)
    listen(game, choice)
    game.interact()
    expect(game.choice).toBe(choice)
    if (choice === 1) {
      driveTo(game, 300, 200)
      driveTo(game, 0, 200)
      driveTo(game, 0, 400)
    } else {
      driveTo(game, 300, 0)
      driveTo(game, 600, 0)
    }
    expect(game.stage).toBe(8)
    expect(game.lines.length).toBeGreaterThan(0)
    listen(game)
    expect(game.heat).toBe(0)
    expect(game.target).toBeUndefined()
    const resumed = new Campaign(saves.at(-1))
    expect(resumed.stage).toBe(8)
    expect(resumed.ending).toBe(game.ending)
    expect(resumed.reward).toBe(game.reward)
    expect(resumed.lines).toHaveLength(0)
  })
}

test('losing the courier freezes play until retrying the chase', () => {
  const game = new Campaign({ stage: 2, choice: 0, found: [] })
  listen(game)
  run(game, 50)
  expect(game.failed).toBeTruthy()
  const time = game.time
  run(game, 1, forward)
  expect(game.time).toBe(time)
  game.restore()
  expect(game.failed).toBe('')
  expect(game.scan).toBe(0)
  expect(game.stage).toBe(2)
  expect(game.health).toBe(100)
})

test('a missed relay deadline restores the full clock and retains collected cells', () => {
  const game = new Campaign({ stage: 5, choice: 0, found: [0] })
  listen(game)
  const remaining = game.clock
  game.clock = dt
  game.step(dt)
  expect(game.failed).toBeTruthy()
  game.restore()
  expect(game.clock).toBe(remaining)
  expect(game.gate).toBe(0)
  expect(game.found).toEqual([0])
})

test('collecting the same power cell twice only pays once', () => {
  const game = new Campaign({ stage: 8, choice: 0, found: [] })
  const cash = game.reward
  game.health = 60
  const cell = packs[0]
  game.car.reset(cell.x, cell.z, 0)
  game.step(dt)
  expect(game.health).toBe(100)
  expect(game.reward).toBeGreaterThan(cash)
  const restored = new Campaign(game.saved)
  restored.car.reset(cell.x, cell.z, 0)
  restored.step(dt)
  expect(restored.reward).toBe(game.reward)
  expect(restored.found).toEqual([0])
})

test('a rear-end impact damages the coupe and slows both vehicles', () => {
  const game = new Campaign({ stage: 1, choice: 0, found: [] })
  const other = game.streets.cars[0]
  const speed = other.speed
  const x = Math.sin(other.yaw),
    z = -Math.cos(other.yaw)
  game.car.reset(other.x - x * 4.7, other.z - z * 4.7, other.yaw)
  game.car.impulse(38 * x, 38 * z)
  game.step(dt)
  expect(game.health).toBeLessThan(100)
  expect(game.car.speed).toBeLessThan(30)
  expect(other.speed).toBeLessThan(speed)
})

test('a struck cone flies, tumbles and settles back on the street', () => {
  const game = new Campaign({ stage: 1, choice: 0, found: [] })
  const cone = game.props.find((prop) => prop.kind === 'cone')!
  const start = cone.z
  game.car.reset(cone.x, cone.z + 2.5, 0)
  game.car.impulse(0, -22)
  game.step(dt)
  expect(cone.y).toBeGreaterThan(0)
  expect(cone.rest).toBe(false)
  game.car.reset(203, 469, 0)
  run(game, 5)
  expect(cone.z).toBeLessThan(start)
  expect(cone.rotation).not.toBe(0)
  expect(cone.y).toBe(0)
  expect(cone.rest).toBe(true)
})

test('the final decision survives a checkpoint, and leaving the car does not cancel a pursuit', () => {
  const game = new Campaign({ stage: 7, choice: 0, found: [] })
  for (let i = game.lines.length; i > 0; i--) game.speak()
  expect(game.lines).toHaveLength(1)
  game.speak(1)
  const resumed = new Campaign(JSON.parse(JSON.stringify(game.saved)))
  expect(resumed.choice).toBe(1)
  expect(resumed.lines).toHaveLength(0)
  resumed.interact()
  run(resumed, 3)
  expect(resumed.heat).toBe(3)
  const seconds = resumed.clock
  resumed.interact()
  expect(resumed.driving).toBe(false)
  run(resumed, 0.25)
  expect(resumed.heat).toBe(3)
  expect(resumed.clock).toBeLessThan(seconds)
})

test('paint requires the earnings threshold and persists across sessions', () => {
  const game = new Campaign({ stage: 1, choice: 0, found: [] })
  game.respray(1)
  expect(game.paint).toBe(0)
  run(game, 10, forward)
  game.respray(1)
  expect(game.paint).toBe(1)
  expect(new Campaign(game.saved).paint).toBe(1)
  game.respray(5)
  expect(game.paint).toBe(1)
})
