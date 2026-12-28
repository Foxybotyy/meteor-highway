import * as T from 'three'
import { dress, startBakes } from '../engine/surfaces'
import { std } from '../engine/model'
import { finishes } from './finishes'
import { ground } from './ground'
import { canopy } from './canopy'
import { pump } from './pumps'
import { shop } from './shop'
import { props, roadside, yardLight } from './props'
import { pickup } from './pickup'
import { tanker } from './tanker'
import { desert } from './desert'
import { print, centred } from './print'

const PI = Math.PI

export const places = [
  ['Mesa Highway', 46.5, 1.5, 29.3, 0, 7.6, 29.0, 37],
  ['Across the plain', 24, 1.7, 38, -128, 40, 96, 50],
  ['Low on the road', 52.5, 0.42, 31.6, 20, 4.2, 30.0, 46],
  ['From the forecourt', 3.5, 1.62, 7.5, -60, 17, 62, 62],
  ['Arriving at dusk', -1.5, 1.05, 14.5, -5.6, 2.75, 0, 58],
  ['At the pump', -10.1, 1.5, 4.9, -8.4, 1.15, 2.2, 48],
  ['Under the canopy', -13.6, 1.62, 6.3, 2, 1.7, -5, 56],
  ['The dials', -8.55, 1.52, 3.75, -8.55, 1.4, 2.3, 42],
  ['Inside the shop', -4.35, 1.75, -11.9, 1.5, 1.2, -15.6, 62],
  ['The pickup', 39.6, 1.5, 27.2, 35.6, 0.95, 30.8, 46],
  ['The tanker', 17.6, 1.6, 7.0, 11.6, 1.5, 1.7, 56],
  ['Shop window', 3.4, 1.6, -5.6, 0.2, 1.7, -14, 58],
  ['Roof and lights', -12.6, 1.4, 3.6, -4, 5.2, -1.5, 60],
  ['Across the highway', -20, 1.55, 41, 2, 4.2, 0, 34],
  ['Drone', 27, 17, 31, 0, 1, -3, 44],
  ['High over the road', 74, 30, 12, -90, 18, 66, 52]
]

export function station(A) {
  const { renderer, scene } = A
  A.tubes = []
  A.breakable = true
  A.panes = []
  const tex = ground(A),
    fault = { map: tex.map.texture, metres: 6, layer: 5 }
  A.mat = finishes(renderer, A.small, fault)
  A.mat.concrete = dress(std(0xffffff, 1), tex.concrete, {
    grit: 0.8,
    crack: { ...fault, wide: 0.8, deep: 0.014 }
  })
  startBakes(renderer)
  A.pumpSign = ['REGULAR', 'PREMIUM'].map((t, i) =>
    print(
      1024,
      196,
      (c, w, h) => {
        const g = c.createLinearGradient(0, 0, w, 0)
        for (const [a, b] of [
          [0, '#d9c8a0'],
          [0.25, '#fff3d6'],
          [0.5, '#e8d8b2'],
          [0.75, '#fff3d6'],
          [1, '#d9c8a0']
        ])
          g.addColorStop(a, b)
        c.fillStyle = g
        c.fillRect(0, 0, w, h)
        c.fillStyle = i ? '#1f5f5a' : '#a02a18'
        c.fillRect(0, h - 34, w, 34)
        c.fillRect(0, 0, w, 12)
        centred(c, 'Mesa', 210, h * 0.45, 'italic bold 124px Georgia', i ? '#1f5f5a' : '#a02a18')
        centred(c, t, 660, h * 0.46, 'bold 96px Arial', '#2a2722', '10px')
      },
      { lit: 1, seed: 20 + i, age: 0.5 }
    )
  )
  A.mat.signRed = std(0xa8301c, 0.42)
  canopy(A)
  for (const [i, [x, z, red]] of [
    [-8.55, 2.3, 1],
    [-5.45, 2.3, 0],
    [-8.55, -2.3, 1],
    [-5.45, -2.3, 0]
  ].entries())
    pump(A, 'Pump ' + (i + 1), x, z, {
      red,
      grade: red ? 'REGULAR' : 'PREMIUM',
      octane: red ? '89' : '94',
      side: x < -7 ? -1 : 1,
      seed: i + 1
    })
  shop(A)
  props(A)
  pickup(A, 'Pickup', 35.6, 29.6, -0.36, {
    body: 0x36757a,
    band: 0xe4dfd0,
    seed: 3,
    open: -1.12,
    lights: true
  })
  pickup(A, 'Pickup 2', -17.2, -10.6, 0.42, { body: 0x8a4a26, seed: 8 })
  tanker(A, 'Fuel tanker', 11.6, 2.2, 0.42)
  yardLight(A)
  roadside(A)
  desert(A)
  A.settings.push([
    'Station lights',
    ['canopyLight', 'Canopy tubes', 0, 3, 0.02, 1],
    ['shopLightLevel', 'Shop', 0, 3, 0.02, 1],
    ['signLight', 'Signs', 0, 3, 0.02, 1],
    ['yardLight', 'Yard light', 0, 3, 0.02, 1],
    ['headlights', 'Truck headlights', 0, 3, 0.02, 1],
    ['flicker', 'Failing tube', 0, 1, 0.02, 0.7]
  ])
  const colour = new T.Color(),
    COOL = new T.Color(0.8, 1, 0.94),
    at = new T.Vector3(),
    glowPool = []
  let last = ''
  A.lamps = c => {
    A.glows.length = 0
    let n = 0
    const glow = (p, color, power, size) => {
      if (power > 0.001) {
        const g = (glowPool[n] ??= { at: new T.Vector3(), color: new T.Color() })
        n++
        g.at.copy(p)
        g.color.copy(color)
        g.power = power
        g.size = size
        A.glows.push(g)
      }
    }
    const t = A.time,
      f =
        Math.sin(t * 1.7) + Math.sin(t * 0.61 + 2) > 1.25
          ? Math.sin(t * 71) * Math.sin(t * 37) > 0.05
            ? 1
            : 0.12
          : 1
    A.canopyTubes.level[7] = 1 - c.flicker * (1 - f)
    for (const L of A.tubes) {
      const k = L === A.canopyTubes ? c.canopyLight : c.shopLightLevel
      L.level.forEach((v, i) => {
        for (const j of [0, 1])
          L.mesh.setColorAt(i * 2 + j, colour.copy(COOL).multiplyScalar(0.035 + L.power * k * v))
      })
      L.mesh.instanceColor.needsUpdate = true
    }
    for (let j = 0; j < 3; j++)
      glow(
        at.set(0, 4.62, (j - 1) * 3.55).applyMatrix4(A.canopyTubes.group.matrixWorld),
        COOL,
        0.42 * c.canopyLight,
        0.5
      )
    A.canopySpots.forEach(l => (l.intensity = 135 * c.canopyLight))
    A.canopyBounce.intensity = 11 * c.canopyLight
    A.canopyWash.forEach(l => (l.intensity = 44 * c.canopyLight))
    A.yardSpot.intensity = 330 * c.yardLight
    A.yardBulb.color.setRGB(1, 0.8, 0.52).multiplyScalar(7 * c.yardLight)
    A.mat.lampInner.emissiveIntensity = 1.1 * c.yardLight
    if (A.props.get('Yard light').visible)
      glow(
        at.set(1.42, 6.24, 0).applyMatrix4(A.yardSpot.parent.matrixWorld),
        colour.setRGB(1, 0.78, 0.5),
        0.5 * c.yardLight,
        0.6
      )
    A.shopLamps?.(c, glow, at, COOL)
    A.beam.intensity = 95 * c.headlights
    A.beamLens.color.setRGB(1, 0.8, 0.52).multiplyScalar(9 * c.headlights + 0.02)
    if (A.props.get('Pickup').visible)
      for (const p of A.beamAt)
        glow(
          at.copy(p).applyMatrix4(A.beamOf.matrixWorld),
          colour.setRGB(1, 0.8, 0.52),
          0.3 * c.headlights,
          0.16
        )
    A.signFace.color.setScalar(1.15 * c.signLight)
    A.priceFace.color.setScalar(1.05 * c.signLight)
    for (const m of A.pumpSign) m.color.setScalar(1.25 * c.signLight)
    const sign = A.props.get('Roadside sign')
    if (sign.visible)
      glow(
        at.set(0, 6.4, 0).applyMatrix4(sign.matrixWorld),
        colour.setRGB(1, 0.86, 0.62),
        0.35 * c.signLight,
        1.2
      )
    const now = c.canopyLight.toFixed(2)
    if (now !== last) {
      last = now
      A.canopySpots.forEach(l => (l.shadow.needsUpdate = true))
    }
  }
}
