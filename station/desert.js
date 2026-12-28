import * as T from 'three'
import { rng, mesh, batch, std } from '../engine/model'
import { sheet } from '../engine/shape'
import { kinds, leafy, scatter, boulder, stone, weave } from './plants'
import { LOT, ROAD } from './ground'

const TAU = Math.PI * 2

export function desert(A) {
  const { scene } = A,
    r = rng(4021),
    o = new T.Object3D(),
    c = new T.Color()
  const outside = (x, z, m) =>
    (x < LOT.x0 - m || x > LOT.x1 + m || z < LOT.z0 - m || z > LOT.z1 + m)
    && (z < ROAD.z0 - 1.2 || z > ROAD.z1 + 1.2)
  const plant = leafy()
  const place = (x, z, sink, s, sy, sz, lean) => {
    o.position.set(x, A.ground(x, z) - sink, z)
    o.rotation.set((r() - 0.5) * lean, r() * 7, (r() - 0.5) * lean)
    o.scale.set(s, sy, sz)
    o.updateMatrix()
    return o.matrix.clone()
  }
  for (const [kind, count, size, near, far, tints, opt] of [
    ['creosote', 400, [0.75, 1.55], 1, 120, [0xffffff, 0xe9e2c8, 0xd8dcc0], { reach: 13, cap: 9 }],
    ['brush', 560, [0.6, 1.3], 0, 75, [0xffffff, 0xe6d4b8, 0xd2c8b8], { reach: 13, cap: 12 }],
    [
      'grass',
      1300,
      [0.35, 0.85],
      -2.2,
      46,
      [0xffffff, 0xf0e0c0, 0xd8d0b4],
      { reach: 16, cap: 80, shade: false }
    ]
  ]) {
    const items = []
    while (items.length < count) {
      const t = r() * Math.PI * 2,
        q = 20 + far * Math.pow(r(), 1.5) * 1.2,
        x = 1 + q * Math.cos(t) * 1.35,
        z = q * Math.sin(t)
      if (!outside(x, z, near) || (near < 0 && r() > 0.5 && outside(x, z, 3))) continue
      const s = size[0] + (size[1] - size[0]) * r() ** 1.6
      items.push({
        x,
        z,
        s,
        m: place(x, z, 0.01, s, s * (0.8 + 0.4 * r()), s, 0.16),
        c: new T.Color(tints[(r() * 3) | 0]).multiplyScalar(0.8 + 0.4 * r())
      })
    }
    kinds[kind].forEach((make, i, all) =>
      scatter(
        A,
        'Scrub',
        make(),
        plant,
        items.filter((_, k) => k % all.length === i),
        opt
      )
    )
  }
  const rock = (A.rock = stone(A.mat.textures.rock)),
    stones = []
  while (stones.length < 620) {
    const edge = r() > 0.6,
      t = r() * Math.PI * 2,
      q = edge ? 20 + 16 * r() : 22 + 70 * r() ** 2,
      x = q * Math.cos(t) * 1.3,
      z = q * Math.sin(t)
    if (!outside(x, z, -0.6)) continue
    const s = edge ? 0.035 + 0.1 * r() ** 3 : 0.05 + 0.42 * r() ** 4.5,
      sy = s * (0.65 + 0.5 * r())
    stones.push({
      x,
      z,
      s: s * 2.6,
      m: place(x, z, sy * (0.1 + 0.14 * r()), s * (0.9 + 0.4 * r()), sy, s * (0.8 + 0.5 * r()), 0.25),
      c: c
        .setRGB(1, 0.93 + 0.1 * r(), 0.86 + 0.2 * r())
        .multiplyScalar(0.75 + 0.5 * r())
        .clone()
    })
  }
  for (let i = 0; i < 4; i++)
    scatter(
      A,
      'Stones',
      [boulder(i + 1, 24, i % 2), boulder(i + 1, 5, i % 2)],
      rock,
      stones.filter((_, k) => k % 4 === i),
      { reach: 13, cap: 7 }
    )
  const fresh = [0x68704a, 0x58633f, 0x7c7c50].map(k => new T.Color(k)),
    dead = [0x6a5136, 0x57432e, 0x806444].map(k => new T.Color(k)),
    UP = new T.Vector3(0, 1, 0)
  ;[
    [42, -31],
    [-44, -22],
    [55, -12],
    [-52, 6],
    [30, -44],
    [-24, -41],
    [64, -48]
  ].forEach(([x, z], i) => {
    const g = A.object('Joshua tree ' + (i + 1), 'Desert', x, A.ground(x, z) - 0.1, z, r() * 6).body,
      w = weave()
    const blade = (p, d, L, W, k, c0, c1) => {
      const a = new T.Vector3().crossVectors(d, UP).normalize(),
        b = new T.Vector3().crossVectors(a, d),
        m = p.clone().addScaledVector(d, L * 0.3),
        tip = p.clone().addScaledVector(d, L),
        n = d.clone().multiplyScalar(0.4).add(b).normalize(),
        l = m
          .clone()
          .addScaledVector(a, W)
          .addScaledVector(b, W * 0.5),
        e = m
          .clone()
          .addScaledVector(a, -W)
          .addScaledVector(b, W * 0.5)
      w.tri(p, l, tip, n.clone().addScaledVector(a, 0.4).normalize(), k, c0, c1, c1 * 1.1)
      w.tri(p, tip, e, n.clone().addScaledVector(a, -0.4).normalize(), k, c0, c1 * 1.1, c1)
    }
    const limb = (pts, rad, bare) => {
      const path = new T.CatmullRomCurve3(pts),
        len = path.getLength(),
        N = Math.max(8, (len * 14) | 0),
        F = path.computeFrenetFrames(N, false),
        R = u => {
          const k = u * (rad.length - 1),
            j = Math.min(rad.length - 2, k | 0)
          return rad[j] + (rad[j + 1] - rad[j]) * (k - j)
        }
      sheet(
        g,
        A.mat.bark,
        18,
        N + 3,
        (u, v) => {
          const cap = Math.max(0, v * (N + 3) - N) / 3,
            t = Math.min(1, (v * (N + 3)) / N),
            k = Math.round(t * N),
            p = path.getPointAt(k / N),
            a = u * TAU,
            q =
              R(t)
                * Math.sqrt(Math.max(0, 1 - cap * cap))
                * (1
                  + 0.1 * Math.sin(a * 3 + k * 0.5 + i) * Math.sin(k * 0.9)
                  + 0.05 * Math.sin(a * 7 + k * 1.7))
              + (bare && t < 0.12 ? 0.1 * (1 - t / 0.12) ** 2 : 0)
          return p
            .addScaledVector(F.normals[k], q * Math.cos(a))
            .addScaledVector(F.binormals[k], q * Math.sin(a))
            .addScaledVector(F.tangents[k], cap * R(1) * 0.8)
            .toArray()
        },
        { closed: true }
      )
      const end = path.getPointAt(1),
        d = F.tangents[N],
        on = (t, a) => {
          const k = Math.round(t * N)
          return [
            path.getPointAt(k / N),
            F.normals[k].clone().multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[k], Math.sin(a)),
            R(t),
            F.tangents[k]
          ]
        }
      const reach = Math.min(0.95, 1.15 / len)
      for (let k = 0; k < 340 * reach * len; k++) {
        const t = 1 - reach * r() ** 1.25,
          [p, out, q, run] = on(t, r() * TAU)
        blade(
          p.addScaledVector(out, q * 0.92),
          out
            .clone()
            .multiplyScalar(0.3 + 0.35 * r())
            .addScaledVector(run, -1)
            .addScaledVector(UP, -0.25)
            .normalize(),
          0.13 + 0.13 * r(),
          0.008,
          dead[(r() * 3) | 0],
          0.35,
          0.55 + 0.6 * r()
        )
      }
      const [a, b] = [F.normals[N], F.binormals[N]]
      for (let k = 0; k < 230; k++) {
        const y = 1 - (1.55 * (k + 0.5)) / 230,
          t = k * 2.39996,
          q = Math.sqrt(Math.max(0, 1 - y * y)),
          e = d
            .clone()
            .multiplyScalar(y)
            .addScaledVector(a, q * Math.cos(t))
            .addScaledVector(b, q * Math.sin(t))
            .add(new T.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.16))
            .normalize()
        blade(
          end
            .clone()
            .addScaledVector(d, -0.05 + 0.1 * y)
            .addScaledVector(e, R(1) * 0.5),
          e,
          0.24 + 0.1 * r(),
          0.0105,
          y < -0.28 ? dead[k % 3] : fresh[k % 3],
          0.35,
          0.75 + 0.5 * r()
        )
      }
    }
    const grow = (pts, rad, d, l, k) => {
      let p = pts.at(-1).clone()
      const e = d.clone()
      for (let j = 0; j < 3; j++) {
        e.add(new T.Vector3(r() - 0.5, 0.1, r() - 0.5).multiplyScalar(0.3)).normalize()
        p = p.clone().addScaledVector(e, l / 3)
        pts.push(p)
        rad.push(Math.max(0.085, rad.at(-1) * 0.94))
      }
      if (!k) {
        limb(pts, rad, pts[0].y < 0.1)
        return
      }
      const n = 2 + (r() > 0.55),
        turn = r() * TAU
      for (let j = n - 1; j >= 0; j--) {
        const t = turn + (j / n) * TAU + 0.5 * r(),
          f = e
            .clone()
            .multiplyScalar(0.75)
            .add(new T.Vector3(Math.cos(t), 0.45 + 0.3 * r(), Math.sin(t)).multiplyScalar(j ? 0.9 : 0.42))
            .normalize(),
          L = l * (0.55 + 0.3 * r())
        if (j)
          grow(
            [p.clone().addScaledVector(e, -rad.at(-1) * 1.5), p.clone().addScaledVector(f, rad.at(-1) * 0.6)],
            [rad.at(-1) * 0.72, rad.at(-1) * 0.8],
            f,
            L,
            k - 1 - (r() > 0.75 && k > 1)
          )
        else grow(pts, rad, f, L, k - 1)
      }
    }
    grow(
      [new T.Vector3(), new T.Vector3((r() - 0.5) * 0.1, 0.5, (r() - 0.5) * 0.1)],
      [0.21, 0.175],
      new T.Vector3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize(),
      1.3 + 0.8 * r(),
      3
    )
    mesh(g, w.geometry(), plant)
    batch(g)
  })
  for (const [R, h, s, k] of [
    [620, 46, 2.1, 0x17131a],
    [880, 92, 5.3, 0x1c1822]
  ]) {
    const pos = [],
      idx = [],
      n = 360
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2,
        y =
          h
          * Math.max(
            0.05,
            0.42
              + 0.26 * Math.sin(a * 5 + s)
              + 0.17 * Math.sin(a * 13 + s * 2)
              + 0.1 * Math.sin(a * 29 + s)
              + 0.05 * Math.sin(a * 61)
              + 0.03 * Math.sin(a * 127)
          )
      pos.push(R * Math.cos(a), -6, R * Math.sin(a), R * Math.cos(a) * 1.02, y, R * Math.sin(a) * 1.02)
      if (i < n) {
        const b = i * 2
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    const m = new T.Mesh(g, std(k, 1, 0, { side: T.DoubleSide }))
    m.name = 'Range'
    scene.add(m)
  }
}
