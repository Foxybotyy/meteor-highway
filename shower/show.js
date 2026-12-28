import * as T from 'three'
import { FIRE } from '../engine/pipeline'
import { smokeNoise, air } from './smoke'
import { trails } from './trails'
import { plumes, fires, dustWave, PLUMES } from './impacts'
import { craters, clods, CRATERS } from './craters'
import { reactions } from '../station/react'

const V = (x, y, z) => new T.Vector3(x, y, z),
  hash = n => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
    return s - Math.floor(s)
  },
  ss = T.MathUtils.smoothstep

export const SOUND = 343,
  LENGTH = 78
const RADIANT = V(-0.13, -0.7, 0.69).normalize()

const aim = (left, up, far) => {
  const a = (left * Math.PI) / 180,
    e = (up * Math.PI) / 180
  return V(46 - far * Math.cos(e) * Math.cos(a), far * Math.sin(e), 29 + far * Math.cos(e) * Math.sin(a))
}

export function script(land) {
  const list = []
  let id = 0
  const way = (k, spread = 0.1) =>
    RADIANT.clone()
      .add(V((hash(k) - 0.5) * spread * 2, (hash(k + 0.3) - 0.5) * spread, (hash(k + 0.7) - 0.5) * spread))
      .normalize()
  const add = o => {
    o.seed = hash(++id * 3.7)
    o.id = id
    list.push(o)
    return o
  }
  const fall = (t, x, z, size, o = {}) =>
    add({
      t,
      to: V(x, land(x, z), z),
      way: o.way || way(id + 1),
      v: o.v || 520,
      T: o.T || 4.2,
      r: o.r || 4.2 * size,
      size,
      smoke: 1,
      rank: o.rank || 0,
      name: o.name
    })
  const burn = (t, p, r, o = {}) => {
    const e = add({
      t,
      to: p,
      way: way(id + 1),
      v: o.v || 440,
      T: o.T || 4.6,
      r,
      size: 0,
      smoke: o.smoke ?? 0.8,
      rank: o.rank || 0,
      split: o.split
    })
    if (o.split)
      for (let i = 0; i < o.split; i++) {
        const w = e.way
            .clone()
            .add(
              V(
                (hash(id + i * 2.1) - 0.5) * 0.22,
                (hash(id + i * 3.3) - 0.5) * 0.16,
                (hash(id + i * 5.7) - 0.5) * 0.22
              )
            )
            .normalize(),
          T1 = 0.55 + 0.9 * hash(id + i),
          v = e.v * (0.62 + 0.3 * hash(id + i * 7))
        add({
          t: t + T1,
          to: p.clone().addScaledVector(w, v * T1),
          way: w,
          v,
          T: T1,
          r: r * (0.3 + 0.28 * hash(id + i * 4)),
          size: 0,
          smoke: 0.55,
          rank: e.rank,
          child: true
        })
      }
    return e
  }
  burn(8.2, aim(-6, 23, 2100), 6.5, { smoke: 0.5 })
  burn(11.6, aim(17, 15, 1900), 7.5, { smoke: 0.6 })
  burn(14.4, aim(-19, 17, 1700), 8.5, { split: 3 })
  burn(17.0, aim(5, 21, 2300), 8, { rank: 0.35 })
  fall(18.6, -1020, 250, 1.75, { v: 760, r: 8.5 })
  burn(20.5, aim(25, 19, 1500), 8, { rank: 0.3 })
  burn(22.2, aim(-12, 13, 1600), 8.5, { split: 4 })
  fall(24.4, -560, -24, 1.05, { v: 640, r: 5.5, rank: 0.1 })
  burn(26, aim(11, 24, 1900), 9, { rank: 0.45 })
  fall(27.6, -760, 470, 1.5, { v: 700, r: 7 })
  burn(29.4, aim(-24, 20, 1400), 7.5, { rank: 0.5 })
  burn(30.6, aim(-3, 17, 1500), 9.5, { split: 3 })
  fall(34, -128, 96, 1.2, { v: 400, r: 4.3, T: 4.6, way: V(-0.2, -0.62, 0.6).normalize(), name: 'close' })
  burn(35.0, aim(20.5, 24, 1500), 8.5)
  burn(35.5, aim(-9, 18, 900), 9.5, { v: 330 })
  burn(35.7, aim(3, 21, 2000), 8)
  burn(36.3, aim(-21, 20, 1450), 8.5, { rank: 0.2 })
  burn(36.1, aim(-14, 14, 1800), 7, { rank: 0.25 })
  burn(36.9, aim(7, 11, 2100), 8, { rank: 0.3 })
  burn(37.4, aim(28, 17, 1700), 7, { rank: 0.55 })
  fall(38.6, -690, -60, 1.15, { v: 640, r: 5.5 })
  burn(39.8, aim(-2, 20, 1700), 8.5, { split: 3, rank: 0.4 })
  fall(42.2, -420, 330, 1.2, { v: 560, r: 5.5 })
  burn(44.5, aim(14, 18, 1900), 8)
  burn(46.8, aim(-17, 21, 1600), 8, { rank: 0.6 })
  fall(48.6, -930, 120, 1.5, { v: 720, r: 7.5, rank: 0.15 })
  burn(51.5, aim(6, 16, 2000), 8.5, { split: 4 })
  burn(55, aim(-11, 22, 2200), 7)
  burn(59, aim(18, 20, 2000), 7.5, { rank: 0.4 })
  burn(63, aim(-5, 18, 2300), 7)
  for (let k = 0; k < 17; k++) {
    const h = hash(k * 2.9 + 1),
      near = hash(k * 5.1)
    burn(
      33.1 + k * 0.42 + h * 0.6,
      aim(-34 + 68 * ((k * 0.382 + 0.13) % 1), 8 + 19 * hash(k * 1.7), 1000 + 1400 * near),
      4.2 + 4.6 * near,
      { rank: 0.12 + 0.8 * hash(k * 8.3), split: h > 0.8 ? 3 : 0, smoke: 0.6 + 0.4 * h }
    )
  }
  return list
}

export function shower(A) {
  const { scene, cam, renderer } = A,
    cfg = A.cfg
  const show = (A.show = {
    t: 4,
    playing: true,
    rate: 1,
    length: LENGTH,
    strikes: [],
    events: script(A.land)
  })
  A.settings.push(
    [
      'Meteor shower',
      ['meteors', 'How many', 0, 1, 0.01, 1],
      ['meteorSize', 'Meteor size', 0.3, 2.5, 0.02, 1],
      ['meteorGlow', 'Brightness', 0.2, 2.5, 0.02, 1],
      ['trailSmoke', 'Trail smoke', 0, 2.5, 0.02, 1],
      ['meteorLight', 'Light on the ground', 0, 3, 0.02, 1],
      ['streaks', 'Shooting stars', 0, 2, 0.02, 1]
    ],
    [
      'Impacts',
      ['impactSize', 'Impact size', 0.4, 2, 0.02, 1],
      ['dust', 'Dust wave', 0, 2, 0.02, 1],
      ['volume', 'Sound volume', 0, 1.5, 0.02, 0.9],
      ['smokeWind', 'Wind (m/s)', 0, 14, 0.1, 6.5],
      ['windTurn', 'Wind direction', -180, 180, 1, -14]
    ]
  )
  air.noise.value = smokeNoise(renderer, A.small ? 64 : 96)
  const trail = trails(A),
    plume = plumes(A),
    burn = fires(A),
    wave = dustWave(A),
    pit = craters(A, A.craterSand),
    throwEarth = clods(A, A.rock),
    W = wave.userData.u
  A.reactors = []
  A.live = () => null
  reactions(A)
  const lamp = (A.skyfire = new T.DirectionalLight(0xffa45c, 0))
  lamp.castShadow = true
  lamp.shadow.autoUpdate = false
  lamp.shadow.mapSize.set(A.small ? 1024 : 2048, A.small ? 1024 : 2048)
  Object.assign(lamp.shadow.camera, { left: -46, right: 46, top: 40, bottom: -40, near: 1, far: 320 })
  lamp.shadow.normalBias = 0.05
  lamp.shadow.bias = -0.0004
  scene.add(lamp, lamp.target)
  const flares = A.flares,
    sum = V(0, 0, 0),
    at = V(0, 0, 0),
    q = V(0, 0, 0),
    wind = V(0, 0, 0),
    middle = V(0, 0, 0),
    rgb = new T.Color(),
    near0 = V(0, 0, 0)
  const pool = []
  let used = 0
  const slot = () => pool[used++] ?? (pool[used - 1] = { at: V(0, 0, 0), way: V(0, 0, 0) })
  const lights = []
  let shadowFrame = 0
  A.strike = (x, z, size = 0.8) => {
    const d = Math.min(
      ...[
        [0, 0],
        [35, 31],
        [11, 2]
      ].map(([a, b]) => Math.hypot(x - a, z - b))
    )
    if (d < 58) return 'Pick a spot farther out on the desert, away from the station.'
    if (Math.hypot(x, z) > 950) return 'That is too far away.'
    const near = [...show.strikes, ...show.events.filter(e => e.size)].some(
      e => Math.hypot(e.to.x - x, e.to.z - z) < 34 && show.t - e.t < 8 && e.t - show.t < 8
    )
    if (near) return 'Something is about to land there already.'
    const s = { t: +(show.t + 2.6).toFixed(3), x: +x.toFixed(2), z: +z.toFixed(2), size }
    A.addStrike(s)
    show.playing = true
    return ''
  }
  A.addStrike = s => {
    const k = hash(s.x * 0.013 + s.z * 0.027 + s.t),
      w = RADIANT.clone()
        .add(V((k - 0.5) * 0.3, 0, (hash(k * 9) - 0.5) * 0.2))
        .normalize()
    show.strikes.push({
      ...s,
      raw: s,
      to: V(s.x, A.land(s.x, s.z), s.z),
      way: w,
      v: 430,
      T: 2.6,
      r: 4 * s.size,
      seed: k,
      smoke: 1,
      rank: 0,
      user: true
    })
    if (show.strikes.length > 6) show.strikes.shift()
  }
  const flash = a =>
    a < 0 ? 0 : 1.0 * Math.exp(-a / 0.1) + 0.34 * Math.exp(-a / 0.75) + 0.05 * Math.exp(-a / 5)
  function evaluate() {
    const t = show.t,
      eye = cam.position,
      G = cfg.meteorGlow,
      list = [],
      burning = [],
      marks = []
    used = 0
    lights.length = 0
    const wa = (cfg.windTurn * Math.PI) / 180
    wind.set(Math.sin(wa) * cfg.smokeWind, 0, -Math.cos(wa) * cfg.smokeWind)
    trail.uniforms.wind.value.copy(wind)
    trail.uniforms.thick.value = cfg.trailSmoke
    trail.uniforms.blaze.value = G
    const shine = (p, power, color) => {
      q.copy(p).sub(eye)
      const d2 = q.lengthSq(),
        e = power / d2
      if (e > 1e-4)
        lights.push({ way: q.clone().multiplyScalar(1 / Math.sqrt(d2)), e, d: Math.sqrt(d2), warm: color })
    }
    let close = null
    for (const e of [...show.events, ...show.strikes]) {
      if ((e.rank > cfg.meteors + 1e-6 && !e.user) || (cfg.meteors === 0 && !e.user)) continue
      const a = t - e.t
      if (a < -e.T || a > 62) continue
      const r = e.r * cfg.meteorSize,
        made = Math.min(e.T, e.T + a)
      if (a < 34) {
        const o = slot(),
          f = made / e.T
        o.at.copy(e.to).addScaledVector(e.way, -e.v * Math.max(0, -a))
        o.way.copy(e.way)
        o.v = e.v
        o.r = r
        o.rest = Math.max(0, a)
        o.made = made
        o.seed = e.seed
        o.kind = 0
        const rise = e.child ? 1 : ss(f, 0, 0.35),
          end = e.size ? 1 : e.child ? 1 - ss(f, 0.35, 1) : 1 - ss(f, 0.9, 1) * 0.7
        o.heat = a < 0 ? rise * end : e.size ? 0 : Math.exp(-a * 9) * 0.4
        o.smoke = e.smoke
        o.fade = (e.child ? 1 : ss(made * e.v, 0, 300)) * (1 - ss(o.rest, 16, 34))
        list.push(o)
        if (a < 0) {
          const flick = 0.86 + 0.14 * Math.sin(t * 47 + e.id * 3) * Math.sin(t * 31 + e.seed * 9)
          shine(o.at, r * r * (e.child ? 5200 : 9000) * rise * end * flick * G, 0.55)
        }
        if (e.split && a > -0.05 && a < 0.8) shine(e.to, r * r * 46000 * Math.exp(-Math.abs(a) * 8) * G, 1)
      }
      if (e.size && a >= 0) {
        const L = e.size * cfg.impactSize,
          far = e.to.distanceTo(eye),
          power = flash(a) * L * L * 3.3e5 * G
        at.copy(e.to)
        at.y += 16 * L
        shine(at, power, a < 0.25 ? 1 : 0.3)
        burning.push({ x: e.to.x, y: e.to.y, z: e.to.z, size: L, age: a, seed: e.seed, far, wind })
        marks.push({
          x: e.to.x,
          y: e.to.y,
          z: e.to.z,
          size: L,
          R: 15 * L,
          age: a,
          seed: e.seed,
          flash: power * 0.045 + L * L * 260 * (1 - ss(a, 20, 60)),
          t: e.t
        })
        const home = Math.hypot(e.to.x - 10, e.to.z - 10)
        if (home < 420 && (!close || e.t > close.e.t)) close = { e, a, L, home }
      }
    }
    const pace = 0.62
    for (let k = Math.floor((t - 1.2) / pace); k <= Math.floor(t / pace); k++) {
      if (k < 0) continue
      const h = hash(k * 1.31 + 5),
        busy = 0.26 + 0.4 * ss(t, 4, 20) * (1 - ss(t, 50, 64) * 0.5)
      if (h > busy * cfg.streaks) continue
      const life = 0.32 + 0.6 * hash(k * 2.7),
        a = t - (k * pace + hash(k) * 0.3)
      if (a < 0 || a > life + 0.22) continue
      const o = slot(),
        v = 1500 + 1500 * hash(k * 4.1),
        left = -46 + 100 * hash(k * 5.3),
        up = 22 + 40 * hash(k * 7.9)
      o.way
        .copy(RADIANT)
        .add(q.set((hash(k * 9.1) - 0.5) * 0.3, 0.25, (hash(k * 8.3) - 0.5) * 0.3))
        .normalize()
      o.at.copy(aim(left, up, 3200)).addScaledVector(o.way, v * Math.min(a, life))
      o.v = v
      o.r = 1.5 + 2.0 * hash(k * 6.1) ** 3
      o.rest = 0
      o.made = Math.min(a, life)
      o.seed = h
      o.kind = 1
      o.smoke = 0
      o.lit = 0
      o.heat =
        G
        * (a < life
          ? ss(a, 0, life * 0.4) * (1 - 0.5 * ss(a, life * 0.7, life))
          : Math.exp(-(a - life) * 16) * 0.5)
        * (0.35 + 0.9 * hash(k * 3.3) ** 2)
      o.fade = 1
      list.push(o)
    }
    trail.set(list)
    burning.sort((a, b) => a.age - b.age)
    plume(burning.slice(0, PLUMES))
    burn(burning.slice(0, PLUMES))
    marks.sort((a, b) => b.t - a.t)
    pit(marks.slice(0, CRATERS))
    A.busy = list.length + burning.length
    throwEarth(
      close ? { x: close.e.to.x, y: close.e.to.y, z: close.e.to.z, size: close.L, age: close.a } : null
    )
    if (close && close.a < 27 && cfg.dust > 0) {
      const { a, L, e } = close,
        front = (330 * (1 - Math.exp(-a / 3.7)) + 3 * a) * L ** 0.7
      wave.visible = true
      W.centre.value.set(e.to.x, Math.min(e.to.y, 0.3), e.to.z, 0)
      W.wave.value.set(
        front,
        cfg.dust * Math.min(1, a * 2.2) * (0.12 + 0.88 * Math.exp(-a / 7.5)) * (1 - ss(a, 20, 27)),
        (8 + 10 * (1 - Math.exp(-a / 1.6))) * L ** 0.6,
        a
      )
      W.seed.value = e.seed
      W.fireAt.value.set(
        e.to.x,
        e.to.y + 18 * L,
        e.to.z,
        (9000 * Math.exp(-a / 1.1) + 900 * Math.exp(-a / 14)) * L * L
      )
    } else wave.visible = false
    let kick = 0
    const live = []
    for (const b of burning) {
      const d = Math.max(20, b.far),
        k = (230 * b.size) / d,
        p = b.age - d / 2600,
        s = b.age - d / SOUND
      if (p > 0) kick += 0.3 * Math.min(1.6, k) * Math.exp(-p * 0.9)
      if (s > 0) kick += 1.9 * Math.min(1.5, k) * Math.exp(-s * 2.4)
    }
    A.kick = Math.min(3, kick)
    if (close) {
      const dx = close.e.to.x - 10,
        dz = close.e.to.z - 10,
        D = close.home,
        k = Math.min(1.15, (170 * close.L) / D),
        near = 38
      near0.set(10 + (dx / D) * near, 1.2, 10 + (dz / D) * near)
      const since = close.a - (D - near) / SOUND
      const state = {
        t,
        since,
        origin: near0,
        strength: k * 4.2,
        arrival: p => since - p.distanceTo(near0) / 340,
        push: p => (k * 4.2) / (1 + 0.014 * p.distanceToSquared(near0))
      }
      for (const f of A.reactors) f(since > -0.5 ? state : null)
    } else for (const f of A.reactors) f(null)
    sum.set(0, 0, 0)
    let total = 0,
      white = 0
    for (const l of lights) {
      sum.addScaledVector(l.way, l.e)
      total += l.e
      white += l.e * l.warm
    }
    A.glare = 0
    if (total > 1e-4) {
      sum.normalize()
      sum.y = Math.max(0.1, sum.y)
      sum.normalize()
      white /= total
      const shown = Math.min(9, total) * cfg.meteorLight
      lamp.intensity = shown
      lamp.color.setRGB(1, 0.4 + 0.34 * white, 0.13 + 0.38 * white)
      middle.set(T.MathUtils.clamp(eye.x, -30, 44) * 0.5 + 4, 0, T.MathUtils.clamp(eye.z, -24, 40) * 0.5 + 4)
      lamp.target.position.copy(middle)
      lamp.position.copy(middle).addScaledVector(sum, 170)
      lamp.target.updateMatrixWorld()
      lamp.updateMatrixWorld()
      if (shown > 0.18 && (shadowFrame++ % 2 === 0 || !show.playing)) lamp.shadow.needsUpdate = true
    } else lamp.intensity = 0
    lights.sort((a, b) => b.e - a.e)
    for (let i = 0; i < flares.at.length; i++) {
      const l = lights[i]
      if (l) {
        flares.at[i].set(l.way.x, l.way.y, l.way.z, Math.min(5, l.e))
        flares.rgb[i].setRGB(1, 0.42 + 0.36 * l.warm, 0.15 + 0.45 * l.warm)
      } else flares.at[i].w = 0
    }
    A.brightest = total
  }
  A.fire = {
    active: true,
    view(depth, into) {
      air.depth.value = depth
      air.solid.value = 1
      air.clip.value.set(cam.near, cam.far)
      air.frameSize.value.set(into.width, into.height)
      cam.getWorldDirection(air.look.value)
      air.eyeAt.value.setFromMatrixPosition(cam.matrixWorld)
      air.steps.value = A.small ? 0.35 : 1
    },
    mirror() {
      air.solid.value = 0
      air.depth.value = null
      air.eyeAt.value.setFromMatrixPosition(cam.matrixWorld).y *= -1
      air.steps.value = 0.12
    }
  }
  A.showEnd = () => show.strikes.reduce((m, s) => Math.max(m, s.t + 16), LENGTH)
  let dim = 1
  A.stepShow = dt => {
    const end = A.showEnd()
    if (show.playing && dt) {
      show.t += dt * show.rate
      if (show.t >= end) {
        show.t = 0
        show.again = true
        A.resetMeter()
      }
    }
    const k0 = !show.playing
      ? 1
      : Math.min(1, Math.max(0, (end - show.t) / 0.8), show.again ? show.t / 0.8 : 1)
    if (show.t > 1) show.again = false
    if (k0 !== dim) {
      dim = k0
      A.canvas.style.opacity = dim < 1 ? dim.toFixed(3) : ''
    }
    const s = A.sun,
      k = cfg.skylight * (1.25 - cfg.dusk)
    air.sunWay.value.copy(s.position).normalize()
    air.sunRgb.value.copy(s.color).multiplyScalar(1.35 * s.intensity + 0.06)
    air.above.value.setRGB(0.3 * k, 0.3 * k, 0.42 * k)
    air.below.value.setRGB(0.21 * k, 0.165 * k, 0.155 * k)
    air.clockT.value = show.t
    air.turn.value = (air.turn.value + 0.61803) % 1
    evaluate()
    const L = A.canopyTubes.group.matrixWorld
    at.set(0, 4.3, 0).applyMatrix4(L)
    W.lampAt.value.set(at.x, at.y, at.z, 16 * cfg.canopyLight)
    const g = A.beamOf
    q.set(1, -0.03, 0).transformDirection(g.matrixWorld)
    W.beamWay.value.copy(q)
    A.beamAt.forEach((p, i) => {
      at.copy(p).applyMatrix4(g.matrixWorld)
      W.beam.value[i].set(at.x, at.y, at.z, A.props.get('Pickup').visible ? 26 * cfg.headlights : 0)
    })
  }
  A.setStrikes = list => {
    show.strikes.length = 0
    for (const s of Array.isArray(list) ? list.slice(0, 6) : [])
      if (
        [s?.t, s?.x, s?.z, s?.size].every(Number.isFinite)
        && Math.hypot(s.x, s.z) < 1000
        && s.size > 0
        && s.size <= 2
      )
        A.addStrike({ t: s.t, x: s.x, z: s.z, size: s.size })
  }
  A.seekShow = t => {
    show.again = false
    show.t = T.MathUtils.clamp(t, 0, A.showEnd() - 0.01)
    A.resetMeter?.()
  }
}
