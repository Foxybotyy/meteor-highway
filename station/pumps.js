import * as T from 'three'
import { box, soft, cyl, rod, curve, panel, mesh, batch, rng, std, group } from '../engine/model'
import { sheet, plate, lathe, bolt, rounded, strut } from '../engine/shape'
import { print, centred } from './print'

const PI = Math.PI

function drums() {
  const make = (ink, ground) =>
    std(0xffffff, 0.55, 0, {
      map: print(
        96,
        1280,
        (c, w, h) => {
          c.fillStyle = ground
          c.fillRect(0, 0, w, h)
          for (let i = 0; i < 10; i++) {
            centred(c, String(i), w / 2, h - (i + 0.5) * 128 + 6, 'bold 112px Arial Narrow, Arial', ink)
            c.fillStyle = '#0004'
            c.fillRect(0, i * 128 - 1, w, 2)
          }
        },
        { age: 0.5, seed: ink.length + ground.length }
      ).map
    })
  return [make('#ece4cf', '#141414'), make('#8d1d10', '#e6dcc2')]
}

function wheel(g, m, x, y, z, w, digit, turn) {
  const R = 0.047,
    at = digit + 0.5 + turn
  sheet(
    g,
    m,
    1,
    10,
    (u, v) => {
      const a = (v - 0.5) * 2.2
      return [x + (u - 0.5) * w, y + R * Math.sin(a), z - R + R * Math.cos(a)]
    },
    { uv: (u, v) => [u, (at + ((v - 0.5) * 2.2) / 0.628) / 10] }
  ).castShadow = false
}

function dialCard(grade, octane) {
  return (c, w, h) => {
    c.fillStyle = '#d9cfb6'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#8d2616'
    c.fillRect(0, 0, w, h * 0.025)
    c.fillRect(0, h * 0.975, w, h * 0.025)
    centred(c, 'THIS SALE', w * 0.18, h * 0.17, '600 34px Arial', '#26231d', '2px')
    centred(c, '$', w * 0.325, h * 0.245, 'bold 70px Arial', '#26231d')
    centred(c, 'GALLONS', w * 0.18, h * 0.48, '600 34px Arial', '#26231d', '2px')
    centred(c, 'PRICE PER GALLON', w * 0.27, h * 0.77, '600 27px Arial', '#26231d', '1px')
    centred(c, 'INCLUDES ALL TAXES', w * 0.27, h * 0.85, '20px Arial', '#4c463a', '1px')
    centred(c, '¢', w * 0.9, h * 0.8, 'bold 58px Arial', '#26231d')
    centred(c, '10THS', w * 0.945, h * 0.37, '600 20px Arial', '#8d2616')
  }
}

export function nozzle(g, M, x, y, z, grip) {
  const n = group(g, '', x, y, z)
  const spout = curve(
    n,
    M.alloy,
    [
      [0, -0.185, -0.052],
      [0, -0.1, -0.04],
      [0, -0.035, -0.018],
      [0, 0.02, 0]
    ],
    0.0105,
    20,
    12
  )
  spout.castShadow = true
  cyl(n, M.dull, 0, -0.186, -0.052, 0.0112, 0.012, 0.0112, 14)
  const spring = []
  for (let i = 0; i < 60; i++) {
    const t = i / 59,
      a = t * PI * 18
    spring.push([0.0135 * Math.cos(a), -0.03 - 0.065 * t, -0.017 - 0.025 * t + 0.0135 * Math.sin(a)])
  }
  curve(n, M.dull, spring, 0.0016, 200, 5)
  lathe(
    n,
    M.alloy,
    [
      [0, -0.035],
      [0.018, -0.033],
      [0.022, -0.015],
      [0.03, 0.004],
      [0.034, 0.035],
      [0.031, 0.06],
      [0.024, 0.082],
      [0.021, 0.11],
      [0.022, 0.135],
      [0.019, 0.14],
      [0, 0.14]
    ],
    0,
    0.02,
    0.004,
    20
  )
  lathe(
    n,
    M.alloy,
    [
      [0, -0.018],
      [0.022, -0.018],
      [0.024, 0],
      [0.022, 0.018],
      [0.01, 0.026],
      [0, 0.026]
    ],
    0,
    0.055,
    0.036,
    16,
    'z'
  )
  const cover = lathe(
    n,
    grip,
    [
      [0.024, 0],
      [0.0275, 0.004],
      [0.0285, 0.03],
      [0.0265, 0.07],
      [0.0245, 0.082],
      [0.022, 0.084]
    ],
    0,
    0.088,
    0.004,
    20
  )
  cover.scale.z = 1.12
  curve(
    n,
    M.alloy,
    [
      [0, 0.045, -0.028],
      [0, 0.04, -0.07],
      [0, 0.075, -0.094],
      [0, 0.135, -0.09],
      [0, 0.168, -0.052],
      [0, 0.165, -0.014]
    ],
    0.0052,
    30,
    8
  )
  const lever = strut(n, M.dull, [0, 0.055, -0.03], [0, 0.142, -0.062], 0.014, 0.006)
  lever.castShadow = false
  bolt(n, M.dull, 0.016, 0.055, -0.028, 0.006, 'x')
  bolt(n, M.dull, -0.016, 0.055, -0.028, 0.006, 'x')
  lathe(
    n,
    M.dull,
    [
      [0.017, 0],
      [0.02, 0.004],
      [0.02, 0.018],
      [0.016, 0.022],
      [0.0185, 0.026],
      [0.0195, 0.06],
      [0.016, 0.064]
    ],
    0,
    0.158,
    0.004,
    18
  )
  return n
}

export function pumpParts(A) {
  const M = A.mat
  if (M.drums) return
  M.drums = drums()
}

export function pump(
  A,
  name,
  x,
  z,
  { grade = 'REGULAR', octane = '87', red = true, side = 1, seed = 1 } = {}
) {
  pumpParts(A)
  const { mat: M } = A,
    g = A.object(name, 'Pumps', x, 0.19, z).body,
    r = rng(seed * 391 + 17),
    W = 0.7,
    D = 0.46,
    skin = red ? M.shellRed : M.shellTeal
  soft(g, M.dark, 0, 0.035, 0, W + 0.05, 0.07, D + 0.05, 0.012)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) bolt(g, M.steel, a * (W / 2 + 0.008), 0.078, b * (D / 2 + 0.008), 0.012)
  box(g, M.black, 0, 0.55, 0, W - 0.05, 0.94, D - 0.045)
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      soft(g, M.brushedUp, a * (W / 2 - 0.02), 0.545, b * (D / 2 - 0.02), 0.04, 0.95, 0.04, 0.012)
  for (const ry of [0, PI]) {
    const f = group(g, '', 0, 0, 0, ry),
      k = ry ? 1 : 0
    const door = plate(f, skin, 0, 0.335, D / 2 - 0.006, W - 0.09, 0.505, 0.016, {
      r: 0.012,
      edge: 0.005,
      holes: [[0, -0.17, 0.4, 0.075, 0.004]]
    })
    for (let i = 0; i < 5; i++) {
      const l = box(f, skin, 0, 0.1445 + i * 0.0165, D / 2 - 0.006, 0.4, 0.017, 0.0025)
      l.rotation.x = -0.75
    }
    plate(f, M.shell, 0, 0.775, D / 2 - 0.006, W - 0.09, 0.355, 0.016, { r: 0.012, edge: 0.005 })
    box(f, M.brushed, 0, 0.5935, D / 2 - 0.002, W - 0.086, 0.012, 0.012)
    const lock = cyl(f, M.chrome, 0.265, 0.545, D / 2 + 0.004, 0.013, 0.01, 0.013, 16)
    lock.rotation.x = PI / 2
    box(f, M.black, 0.265, 0.545, D / 2 + 0.0095, 0.002, 0.01, 0.002)
    plate(f, M.dull, -0.255, 0.545, D / 2 + 0.003, 0.075, 0.03, 0.008, {
      r: 0.013,
      holes: [[0, 0, 0.055, 0.014, 0.007]]
    })
    for (const a of [-1, 1])
      for (const y of [0.115, 0.555, 0.625, 0.93])
        bolt(f, M.dull, a * 0.292, y, D / 2 + 0.0025, 0.005, 'z', 0.003)
    const badge = print(
      1024,
      512,
      (c, w, h) => {
        centred(c, 'Mesa', w / 2, h * 0.4, 'italic bold 270px Georgia', '#a02a18')
        c.fillStyle = '#a02a18'
        c.fillRect(w * 0.2, h * 0.7, w * 0.6, 9)
        centred(c, grade, w / 2, h * 0.86, 'bold 92px Arial', '#2a2722', '20px')
      },
      { clear: true, age: 0.8, seed: seed + k }
    )
    panel(f, badge, -0.045, 0.785, D / 2 + 0.0035, 0.42, 0.21)
    panel(
      f,
      print(
        256,
        320,
        (c, w, h) => {
          c.fillStyle = '#e0b22a'
          c.fillRect(0, 0, w, h)
          c.strokeStyle = '#1b1a17'
          c.lineWidth = 9
          c.strokeRect(12, 12, w - 24, h - 24)
          centred(c, octane, w / 2, h * 0.43, 'bold 150px Arial', '#1b1a17')
          centred(c, 'MINIMUM OCTANE', w / 2, h * 0.72, 'bold 22px Arial', '#1b1a17')
          centred(c, 'RATING (R+M)/2', w / 2, h * 0.81, 'bold 21px Arial', '#1b1a17')
        },
        { seed: seed * 3 + k, age: 0.6 }
      ),
      0.235,
      0.83,
      D / 2 + 0.0032,
      0.08,
      0.1,
      0
    ).rotation.z = 0.03 * (r() - 0.5)
    panel(
      f,
      print(
        512,
        220,
        (c, w, h) => {
          c.fillStyle = '#cfc7b2'
          c.fillRect(0, 0, w, h)
          c.fillStyle = '#8d1d10'
          c.fillRect(0, 0, w, 56)
          centred(c, 'STOP ENGINE  ·  NO SMOKING', w / 2, 29, 'bold 29px Arial', '#efe7d2')
          c.fillStyle = '#38342c'
          c.font = '22px Arial'
          c.textAlign = 'left'
          ;[
            'It is unlawful to dispense gasoline into',
            'any portable container unless it is',
            'approved and marked as required.'
          ].forEach((t, i) => c.fillText(t, 24, 92 + i * 38))
        },
        { seed: seed * 5 + k, age: 0.7 }
      ),
      0.17,
      0.655,
      D / 2 + 0.0032,
      0.2,
      0.086
    )
    panel(
      f,
      print(
        256,
        256,
        (c, w) => {
          c.beginPath()
          c.arc(128, 128, 120, 0, 7)
          c.fillStyle = '#2f6f8a'
          c.fill()
          c.strokeStyle = '#efe7d2'
          c.lineWidth = 7
          c.beginPath()
          c.arc(128, 128, 104, 0, 7)
          c.stroke()
          centred(c, '73', 128, 122, 'bold 96px Arial', '#efe7d2')
          centred(c, 'WEIGHTS & MEASURES', 128, 56, 'bold 17px Arial', '#efe7d2')
          centred(c, 'TESTED  ·  SEALED', 128, 196, 'bold 19px Arial', '#efe7d2')
        },
        { clear: true, seed: seed * 9 + k, age: 0.2 }
      ),
      -0.262,
      0.905,
      D / 2 + 0.0036,
      0.052,
      0.052
    ).castShadow = false
    plate(f, M.dull, 0.235, 0.115, D / 2 + 0.003, 0.105, 0.04, 0.002, { r: 0.004, edge: 0.0005 })
    panel(
      f,
      print(
        512,
        196,
        (c, w, h) => {
          centred(c, 'MESA MEASURING PUMP CO.', w / 2, 48, 'bold 31px Arial', '#1b1a18')
          centred(c, 'MODEL 1172-B    SERIAL ' + (40218 + seed * 173), w / 2, 102, '26px Arial', '#1b1a18')
          centred(c, '115 V    60 CY    1/3 HP', w / 2, 152, '26px Arial', '#1b1a18')
        },
        { clear: true, seed: seed * 11, age: 0.2 }
      ),
      0.235,
      0.115,
      D / 2 + 0.0045,
      0.1,
      0.037
    ).castShadow = false
    const y = 1.245
    box(f, M.brushed, 0, 0.985, D / 2 - 0.028, W - 0.03, 0.045, 0.05)
    plate(f, M.shellBlack, 0, y, D / 2 + 0.002, W - 0.01, 0.45, 0.03, {
      r: 0.022,
      edge: 0.006,
      holes: [[0, 0, 0.592, 0.352, 0.016]],
      steps: 6
    })
    plate(f, M.chrome, 0, y, D / 2 + 0.019, 0.616, 0.376, 0.012, {
      r: 0.02,
      edge: 0.0045,
      holes: [[0, 0, 0.58, 0.34, 0.012]],
      steps: 6
    })
    const card = std(0xffffff, 0.62, 0, {
      map: print(1024, 600, dialCard(grade, octane), { seed: seed * 7 + k, age: 0.6 }).map,
      emissive: 0xffe9c4,
      emissiveIntensity: 0.16
    })
    card.emissiveMap = card.map
    const holes = [],
      cells = []
    const row = (cy, x0, n, w, lead, value) => {
      const s = String(value).padStart(n, '0')
      for (let i = 0; i < n; i++) {
        const cx = x0 + i * (w + 0.012) + (i >= lead ? 0.016 : 0)
        holes.push([cx, cy, w, 0.074, 0.004])
        cells.push([cx, cy, w, +s[i], i === n - 1])
      }
    }
    row(0.088, -0.055, 4, 0.058, 2, ((seed * 317) % 3900) + 200)
    row(-0.014, -0.055, 4, 0.058, 2, ((seed * 173) % 1900) + 120)
    row(-0.112, 0.085, 3, 0.04, 3, [659, 729, 599][seed % 3])
    const shape = rounded(0.586, 0.346, 0.01)
    for (const [a, b, w, h, q] of holes) shape.holes.push(rounded(w, h, q, a, b, T.Path))
    const geo = new T.ShapeGeometry(shape, 4),
      p = geo.attributes.position,
      uv = geo.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.586 + 0.5, p.getY(i) / 0.346 + 0.5)
    mesh(f, geo, card, 0, y, D / 2 - 0.01).castShadow = false
    if (A.film && name === 'Pump 2' && !ry) {
      const live = group(f, 'Register')
      live.userData.articulated = true
      A.register = cells.map(([a, b, w, d], i) => {
        const m = M.drums[i > 7 ? 1 : 0].clone()
        m.map = m.map.clone()
        m.map.wrapT = T.RepeatWrapping
        m.map.needsUpdate = true
        wheel(live, m, a, y + b, D / 2 - 0.013, w - 0.003, 0, 0)
        return m
      })
      A.registerStart = cells.map(c => c[3])
    } else
      cells.forEach(([a, b, w, d, last], i) =>
        wheel(
          f,
          M.drums[i > 7 ? 1 : 0],
          a,
          y + b,
          D / 2 - 0.013,
          w - 0.003,
          d,
          last ? (r() - 0.5) * 0.55 : (r() - 0.5) * 0.05
        )
      )
    for (const [a, b] of [
      [0.046, 0.053],
      [0.046, -0.049]
    ])
      mesh(f, new T.CircleGeometry(0.005, 10), M.black, a + 0.0145, y + b, D / 2 - 0.0085)
    const pane = panel(f, M.dialGlass, 0, y, D / 2 + 0.017, 0.584, 0.344)
    pane.renderOrder = 2
    plate(f, M.brushed, 0, 1.555, D / 2 - 0.012, W - 0.004, 0.165, 0.022, {
      r: 0.012,
      edge: 0.004,
      holes: [[0, 0, 0.63, 0.115, 0.008]]
    })
    panel(f, A.pumpSign[red ? 0 : 1], 0, 1.555, D / 2 - 0.014, 0.636, 0.121)
  }
  box(g, M.dark, 0, 1.555, 0, W - 0.03, 0.15, D - 0.07)
  soft(g, M.shellBlack, 0, 1.245, 0, W - 0.016, 0.446, D - 0.03, 0.02)
  sheet(g, M.brushed, 8, [0, 0.12, 0.5, 0.88, 1], (u, v) => [
    (u - 0.5) * (W + 0.03),
    1.648 + 0.014 * Math.sin(PI * v) + (v === 0 || v === 1 ? -0.022 : 0),
    (v - 0.5) * (D + 0.03)
  ])
  for (const a of [-1, 1]) soft(g, M.brushed, a * (W / 2 + 0.01), 1.632, 0, 0.008, 0.03, D + 0.026, 0.003)
  for (const s of [-1, 1]) {
    box(g, M.brushedUp, s * (W / 2 - 0.014), 0.545, 0, 0.016, 0.94, D - 0.08)
    for (let i = 0; i < 9; i++)
      soft(g, M.brushedUp, s * (W / 2 - 0.004), 0.6, -0.152 + i * 0.038, 0.012, 0.76, 0.017, 0.005)
    box(g, M.brushed, s * (W / 2 - 0.01), 1.555, 0, 0.02, 0.158, D - 0.03)
    plate(g, M.dull, s * (W / 2 + 0.0015), 0.155, 0, 0.24, 0.085, 0.006, { ry: (s * PI) / 2, r: 0.008 })
    for (const a of [-1, 1]) bolt(g, M.dull, s * (W / 2 + 0.005), 0.155, a * 0.105, 0.006, 'x', 0.004)
  }
  const s = side,
    h = group(g, '', s * (W / 2), 0, 0.03)
  plate(h, M.shellBlack, s * 0.012, 1.17, 0, 0.15, 0.335, 0.024, { ry: PI / 2, r: 0.018, edge: 0.006 })
  soft(h, M.shellBlack, s * 0.052, 1.035, -0.036, 0.075, 0.105, 0.095, 0.014)
  box(h, M.black, s * 0.052, 1.084, -0.036, 0.052, 0.012, 0.07)
  soft(h, M.dull, s * 0.06, 1.235, 0.05, 0.075, 0.014, 0.02, 0.005)
  const lever = soft(h, M.chrome, s * 0.034, 1.275, -0.05, 0.022, 0.095, 0.012, 0.005)
  lever.rotation.x = 0.35
  cyl(h, M.chrome, s * 0.028, 1.235, -0.034, 0.011, 0.022, 0.011, 14).rotation.z = PI / 2
  const loose = A.film && name === 'Pump 2'
  if (!loose) {
    const nz = nozzle(h, M, s * 0.066, 1.165, 0.006, red ? M.gripBlack : M.gripRed)
    nz.rotation.z = -s * 0.05
  }
  const mx = s * (W / 2 + 0.022),
    mz = -0.15
  curve(
    g,
    M.chrome,
    [
      [mx, 0.62, mz],
      [mx, 1.2, mz],
      [mx, 1.86, mz],
      [mx + s * 0.02, 2.02, mz],
      [mx + s * 0.105, 2.085, mz],
      [mx + s * 0.175, 2.05, mz]
    ],
    0.0125,
    50,
    12
  )
  for (const y of [0.7, 1.1, 1.5]) soft(g, M.dull, s * (W / 2 + 0.012), y, mz, 0.03, 0.03, 0.045, 0.006)
  cyl(g, M.dull, mx + s * 0.175, 2.045, mz, 0.018, 0.022, 0.018, 14)
  const top = [s * (W / 2 + 0.198), 1.8, mz + 0.02]
  rod(g, M.black, [mx + s * 0.175, 2.04, mz], top, 0.003, 6)
  cyl(g, M.dull, top[0], top[1], top[2], 0.024, 0.03, 0.024, 14)
  lathe(
    g,
    M.dull,
    [
      [0.012, -0.02],
      [0.024, -0.02],
      [0.024, 0.012],
      [0.018, 0.016],
      [0.018, 0.05]
    ],
    s * (W / 2 + 0.006),
    1.405,
    -0.105,
    16,
    'x'
  ).scale.x = s
  const o = W / 2 + 0.066,
    hose = curve(
      g,
      M.rubber,
      loose
        ? A.film.hose(top)
        : [
            [s * (W / 2 + 0.04), 1.405, -0.105],
            [s * (W / 2 + 0.1), 1.43, -0.115],
            [s * (W / 2 + 0.165), 1.66, mz + 0.01],
            [top[0], 1.8, top[2]],
            [s * (W / 2 + 0.232), 1.62, mz + 0.05],
            [s * (W / 2 + 0.25), 1.05, -0.09],
            [s * (W / 2 + 0.262), 0.42, -0.03],
            [s * (W / 2 + 0.285), 0.09, 0.07],
            [s * (W / 2 + 0.25), 0.02, 0.205],
            [s * (W / 2 + 0.15), 0.02, 0.285],
            [s * (W / 2 + 0.075), 0.13, 0.3],
            [s * (W / 2 + 0.07), 0.48, 0.235],
            [s * (W / 2 + 0.08), 0.98, 0.135],
            [s * (o + 0.02), 1.3, 0.082],
            [s * (o + 0.022), 1.436, 0.066],
            [s * (o + 0.013), 1.44, 0.042],
            [s * (o + 0.011), 1.388, 0.034]
          ],
      0.0148,
      150,
      12
    )
  hose.castShadow = true
  batch(g)
}
