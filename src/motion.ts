export type Pose = { x: number; z: number; yaw: number }
export type DriverInput = { gas: number; steer: number; brake: boolean; boost: boolean }

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const laneOffset = (n: number) => n - Math.round(n / 100) * 100

export function allowed(x: number, z: number, margin: number) {
  const half = 12 - margin
  return (
    x >= -half &&
    x <= 600 + half &&
    z >= -half &&
    z <= 600 + half &&
    (Math.abs(laneOffset(x)) <= half || Math.abs(laneOffset(z)) <= half)
  )
}

// All distances use metres, with heading zero facing north (-Z). Keep velocity
// in world coordinates so a quick turn or a hit can break traction.
export class Motor implements Pose {
  x: number
  z: number
  yaw: number
  vx = 0
  vz = 0
  steering = 0
  drift = 0
  boost = false
  charge = 1
  roll = 0
  pitch = 0
  impact = 0
  private cooldown = 0
  private contact = false

  constructor(x: number, z: number, yaw = 0) {
    this.x = x
    this.z = z
    this.yaw = yaw
    this.constrain()
  }

  get speed() {
    return this.vx * Math.sin(this.yaw) - this.vz * Math.cos(this.yaw)
  }

  reset(x: number, z: number, yaw: number) {
    this.x = x
    this.z = z
    this.yaw = yaw
    this.vx = this.vz = this.steering = this.drift = 0
    this.roll = this.pitch = this.impact = this.cooldown = 0
    this.boost = this.contact = false
    this.charge = 1
    this.constrain()
  }

  impulse(x: number, z: number) {
    this.vx += x
    this.vz += z
  }

  step(dt: number, input: DriverInput) {
    if (dt <= 0) return
    const gas = clamp(input.gas, -1, 1)
    const turn = clamp(input.steer, -1, 1)
    const brake = input.brake
    const before = this.speed
    const v = Math.abs(before)
    const braking = gas * before < 0
    const side = this.vx * Math.cos(this.yaw) + this.vz * Math.sin(this.yaw)

    // A short steering ramp makes a tapped key usable for small corrections.
    const travel = dt * (turn === 0 ? 10 : 6.5)
    this.steering += clamp(turn - this.steering, -travel, travel)
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.boost = input.boost && gas > 0 && !brake && !braking && this.cooldown === 0
    this.charge = clamp(this.charge + dt * (this.boost ? -1 / 2.8 : 1 / 8), 0, 1)
    if (this.charge < 1e-8) {
      this.charge = 0
      this.cooldown = 3
    }

    // Engine thrust against quadratic drag gives 38 m/s on level ground,
    // or 52 m/s with boost. Brake fully before engaging the opposite gear.
    let forward = before
    if (braking || brake || gas === 0) {
      const decel = braking ? 17 * Math.abs(gas) : brake ? 10 - 5 * Math.abs(gas) : 1.9
      forward = Math.sign(before) * Math.max(0, v - (decel + 0.007 * v * v) * dt)
    } else {
      const thrust = gas > 0 ? (this.boost ? 19 : 10.1) : 7
      const drag = gas > 0 ? 0.007 : 0.049
      forward += dt * (gas * thrust - drag * before * v)
    }

    // Bicycle steering at low speed, bounded yaw rate at high speed. Ease
    // around a wall at walking pace if the bumper is pinned under throttle.
    const rate = brake ? 3.05 : Math.min(2.1, 55 / (v + 4))
    const crawl = this.contact && v < 3 && !brake ? gas * 5 : forward
    const delta = this.steering * clamp(crawl * (brake ? 0.32 : 0.22), -rate, rate) * dt
    this.yaw += delta

    // The rear tyres regain sideways grip progressively after handbraking.
    // Project momentum onto the new heading, retaining some slip for skids.
    const slip = delta * (brake ? 0.85 : 0.75)
    const longitudinal = forward * Math.cos(slip) + side * Math.sin(slip)
    const lateral =
      (side * Math.cos(slip) - forward * Math.sin(slip)) * Math.exp(-(brake ? 3.6 : 13) * dt)
    const sin = Math.sin(this.yaw)
    const cos = Math.cos(this.yaw)
    this.vx = longitudinal * sin + lateral * cos
    this.vz = -longitudinal * cos + lateral * sin
    this.x += this.vx * dt
    this.z += this.vz * dt
    this.impact = 0
    this.constrain(dt)

    const load = 1 - Math.exp(-9 * dt)
    const tilt = clamp(((this.speed - before) * 0.003) / dt, -0.085, 0.055)
    const lean = clamp((delta * before * 0.002) / dt, -0.09, 0.09)
    this.pitch += (tilt - this.pitch) * load
    this.roll += (lean - this.roll) * load
    const skid = Math.max(Math.abs(lateral) - 2.8, brake ? v * 0.43 : 0)
    this.drift += (clamp(skid / 7, 0, 1) - this.drift) * load
  }

  private constrain(dt = 0) {
    // Project the 4.7 x 2.25 m car onto the axes of the grid. At the corner
    // of a block, the smaller penetration chooses the road to slide along.
    const sin = Math.abs(Math.sin(this.yaw))
    const cos = Math.abs(Math.cos(this.yaw))
    const halfX = 12 - (2.35 * sin + 1.125 * cos)
    const halfZ = 12 - (2.35 * cos + 1.125 * sin)
    let x = clamp(this.x, -halfX, 600 + halfX)
    let z = clamp(this.z, -halfZ, 600 + halfZ)
    const dx = laneOffset(x)
    const dz = laneOffset(z)
    const overlapX = Math.abs(dx) - halfX
    const overlapZ = Math.abs(dz) - halfZ
    if (overlapX > 0 && overlapZ > 0) {
      if (overlapX < overlapZ) x -= Math.sign(dx) * overlapX
      else z -= Math.sign(dz) * overlapZ
    }
    // A modest restitution on the normal preserves tangential velocity.
    const hitX = (this.x - x) * this.vx > 0
    const hitZ = (this.z - z) * this.vz > 0
    this.contact = hitX || hitZ
    if (this.contact) {
      this.impact = Math.hypot(hitX ? this.vx : 0, hitZ ? this.vz : 0)
      const rebound = this.impact > 2 ? -0.18 : 0
      const slide = Math.max(0.8, 1 - this.impact * 0.01)
      this.vx *= hitX ? rebound : slide
      this.vz *= hitZ ? rebound : slide
      // A glancing bumper strike turns the body to follow the wall. Give
      // active steering priority, especially in a handbrake turn.
      const angle = Math.atan(Math.tan(this.yaw - (hitX ? 0 : Math.PI / 2)))
      if (Math.abs(angle) < 0.98 && Math.abs(this.speed) > 1.5 && Math.abs(this.steering) < 0.25) {
        this.yaw -= clamp(angle, -1.6 * dt, 1.6 * dt)
      }
    }
    this.x = x
    this.z = z
  }
}
