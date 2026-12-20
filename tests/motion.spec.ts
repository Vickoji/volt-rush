import { expect, test } from '@playwright/test'
import { allowed, Motor, type DriverInput } from '../src/motion'

function drive(car: Motor, seconds: number, controls: Partial<DriverInput> = {}) {
  const input = { gas: 1, steer: 0, brake: false, boost: false, ...controls }
  for (let i = 0; i < Math.round(seconds * 90); i++) car.step(1 / 90, input)
}

test('the road grid includes intersections and reserves clearance at the waterfront', () => {
  expect(allowed(100, 250, 1)).toBe(true)
  expect(allowed(125, 111, 1)).toBe(true)
  expect(allowed(125, 111.1, 1)).toBe(false)
  expect(allowed(-11, 300, 1)).toBe(true)
  expect(allowed(611.1, 300, 1)).toBe(false)
})

test('the coupe builds speed, needs braking distance, then shifts into reverse', () => {
  const car = new Motor(203, 469)
  drive(car, 3.5)
  expect(car.speed * 3.6).toBeCloseTo(100, -1)
  const brakingPoint = car.z
  drive(car, 1, { gas: -1 })
  expect(car.pitch).toBeLessThan(0)
  expect(car.speed).toBeGreaterThan(0)
  expect(brakingPoint - car.z).toBeGreaterThan(15)
  drive(car, 1, { gas: -1 })
  expect(car.speed).toBeLessThan(0)
  expect(car.x).toBe(203)
})

test('the handbrake sacrifices speed and traction to make a tight corner', () => {
  const car = new Motor(203, 421)
  car.impulse(0, -28)
  drive(car, 0.6, { steer: 1, brake: true })
  expect(car.yaw).toBeCloseTo(Math.PI / 2, 1)
  expect(car.roll).toBeGreaterThan(0)
  expect(car.drift).toBeGreaterThan(0.8)
  expect(car.vz).toBeLessThan(-6)
  expect(car.speed).toBeLessThan(20)
  drive(car, 0.7)
  expect(car.drift).toBeLessThan(0.05)
  expect(car.x).toBeGreaterThan(215)
})

test('boost runs out, cools down, and resets cleanly for another mission', () => {
  const car = new Motor(200, 600)
  drive(car, 5)
  expect(car.speed).toBeLessThan(38)
  drive(car, 2, { boost: true })
  expect(car.speed).toBeGreaterThan(45)
  expect(car.charge).toBeLessThan(0.3)
  expect(car.boost).toBe(true)
  drive(car, 1, { boost: true })
  expect(car.boost).toBe(false)
  const low = car.charge
  drive(car, 1)
  expect(car.charge).toBeGreaterThan(low)
  car.reset(203, 469, 0)
  expect(car).toEqual(new Motor(203, 469))
})

test('a glancing strike retains momentum along the wall and a head-on hit bounces', () => {
  const car = new Motor(210, 150, Math.PI / 6)
  car.impulse(15, -26)
  drive(car, 1 / 90)
  expect(car.impact).toBeGreaterThan(10)
  expect(car.vx).toBeLessThan(0)
  expect(car.vz).toBeLessThan(-20)
  drive(car, 1)
  expect(car.z).toBeLessThan(140)
  expect(allowed(car.x, car.z, 1)).toBe(true)

  car.reset(200, -9.6, 0)
  car.impulse(0, -30)
  drive(car, 1 / 90)
  expect(car.impact).toBeGreaterThan(29)
  expect(car.speed).toBeLessThan(0)
  drive(car, 1 / 90)
  expect(car.impact).toBe(0)
  drive(car, 2)
  drive(car, 2, { steer: 1 })
  expect(car.x).toBeGreaterThan(202)
  expect(allowed(car.x, car.z, 1)).toBe(true)
})
