import * as T from 'three'
import rumble from './sounds/rumble.mp3'
import blast from './sounds/blast.mp3'
import crack from './sounds/crack.mp3'
import roar from './sounds/roar.mp3'
import debris from './sounds/debris.mp3'
import gust from './sounds/gust.mp3'
import dusk from './sounds/dusk.mp3'

const FILES = { rumble, blast, crack, roar, debris, gust, dusk },
  SPEED = 343
const LEVEL = { rumble: 1.7, blast: 1, crack: 1.5, roar: 2.8, debris: 0.9, gust: 4, dusk: 2.6 },
  SKIP = { debris: 1.35, gust: 3.4 }

export function sounds(A) {
  const show = A.show,
    voices = new Map(),
    clips = {},
    side = new T.Vector3(),
    q = new T.Vector3()
  let ac,
    out,
    bed,
    ready = null,
    on = false
  async function open() {
    ac = new (window.AudioContext || window.webkitAudioContext)()
    const limit = ac.createDynamicsCompressor()
    limit.threshold.value = -9
    limit.ratio.value = 8
    limit.attack.value = 0.002
    limit.release.value = 0.35
    out = ac.createGain()
    out.gain.value = 0
    out.connect(limit).connect(ac.destination)
    await Promise.all(
      Object.entries(FILES).map(async ([k, url]) => {
        if (!url) return void (clips[k] = ac.createBuffer(1, 441000, 44100))
        const s = atob(url.slice(url.indexOf(',') + 1)),
          b = new Uint8Array(s.length)
        for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i)
        clips[k] = await ac.decodeAudioData(b.buffer)
      })
    )
    bed = ac.createGain()
    bed.gain.value = LEVEL.dusk * 0.55
    const s = ac.createBufferSource()
    s.buffer = clips.dusk
    s.loop = true
    s.connect(bed).connect(out)
    s.start()
  }
  const cues = [],
    cue = (id, clip, at, gain, p, tone = 20000) => {
      if (gain > 0.015)
        cues.push({ id, clip, at: at - (SKIP[clip] || 0), begin: at, gain: gain * LEVEL[clip], p, tone })
    }
  function gather() {
    cues.length = 0
    const eye = A.cam.position,
      G = A.cfg
    for (const e of [...show.events, ...show.strikes]) {
      if ((!e.user && (e.rank > G.meteors + 1e-6 || G.meteors === 0)) || e.child) continue
      const d = Math.max(30, e.to.distanceTo(eye)),
        at = e.t + d / SPEED,
        id = e.user ? 's' + e.t + e.to.x : 'e' + e.id
      if (e.size) {
        const L = e.size * G.impactSize,
          near = 1 - T.MathUtils.smoothstep(d, 260, 650)
        cue(
          id + 'r',
          'rumble',
          at,
          Math.min(1, 0.55 * L * Math.pow(420 / d, 0.7)) * (1 - 0.6 * near),
          e.to,
          Math.max(500, 5e6 / (d + 200))
        )
        if (near > 0) {
          cue(id + 'b', 'blast', at - 0.05, Math.min(1.25, 1.5 * L * near * Math.pow(180 / d, 0.5)), e.to)
          cue(id + 'i', 'roar', e.t - 2.3, 0.5 * near * G.meteorSize, e.to, 6000)
          cue(
            id + 'd',
            'debris',
            e.t + 2.6 + d / 220,
            Math.min(0.8, 0.7 * L * (1 - T.MathUtils.smoothstep(d, 140, 300))),
            e.to
          )
          let a = 0
          while (a < 12 && (330 * (1 - Math.exp(-a / 3.7)) + 3 * a) * L ** 0.7 < d) a += 0.1
          if (a < 12) cue(id + 'g', 'gust', e.t + a - 1.5, Math.min(0.95, 0.8 * G.dust * near), e.to)
        }
      } else if (e.r >= 8 || e.split)
        cue(
          id + 'c',
          'crack',
          at,
          Math.min(0.5, ((e.split ? 0.5 : 0.26) * 1100) / d) * G.meteorSize,
          e.to,
          2600
        )
    }
  }
  function stop(fade = 0.12) {
    for (const v of voices.values()) {
      v.gain.gain.cancelScheduledValues(ac.currentTime)
      v.gain.gain.setTargetAtTime(0, ac.currentTime, fade / 3)
      v.source.stop(ac.currentTime + fade)
    }
    voices.clear()
  }
  let rate = 1,
    last = 0
  A.stepSound = () => {
    if (!on || !ready || !clips.dusk) return
    const t = show.t,
      jump = t < last - 0.01 || t > last + 0.6
    last = t
    if (!show.playing || jump || rate !== show.rate) {
      if (voices.size) stop()
      rate = show.rate
      if (!show.playing) return
    }
    out.gain.setTargetAtTime(A.cfg.volume, ac.currentTime, 0.1)
    gather()
    side.set(1, 0, 0).applyQuaternion(A.cam.quaternion)
    for (const c of cues) {
      const v = voices.get(c.id),
        b = clips[c.clip],
        from = t - c.at
      q.copy(c.p).sub(A.cam.position).normalize()
      const pan = T.MathUtils.clamp(q.dot(side), -1, 1) * 0.65
      if (v) {
        v.pan.pan.setTargetAtTime(pan, ac.currentTime, 0.1)
        continue
      }
      if (t < c.begin || from > b.duration - 0.05) continue
      const source = ac.createBufferSource(),
        gain = ac.createGain(),
        tone = ac.createBiquadFilter(),
        p = ac.createStereoPanner()
      source.buffer = b
      source.playbackRate.value = rate
      tone.frequency.value = Math.min(20000, c.tone)
      p.pan.value = pan
      gain.gain.setValueAtTime(t - c.begin > 0.1 || SKIP[c.clip] ? 0 : c.gain, ac.currentTime)
      if (t - c.begin > 0.1 || SKIP[c.clip]) gain.gain.linearRampToValueAtTime(c.gain, ac.currentTime + 0.08)
      source.connect(tone).connect(p).connect(gain).connect(out)
      source.start(0, from)
      voices.set(c.id, { source, gain, pan: p })
      source.onended = () => {
        if (voices.get(c.id)?.source === source) voices.get(c.id).done = true
      }
    }
    for (const [id, v] of voices)
      if (v.done) {
        const c = cues.find(c => c.id === id)
        if (!c || show.t > c.at + clips[c.clip].duration) voices.delete(id)
      }
  }
  A.setSound = async v => {
    on = v
    if (v) {
      ready ??= open()
      try {
        await ready
      } catch (e) {
        on = false
        ready = null
        A.note('Sound could not start in this browser.')
        return false
      }
      ac.resume()
      last = show.t
    }
    if (ac && out) {
      out.gain.setTargetAtTime(on ? A.cfg.volume : 0, ac.currentTime, 0.12)
      if (!on) stop()
    }
    return on
  }
  A.soundState = () => ({
    on,
    context: ac?.state,
    playing: [...voices.keys()],
    cues: cues.map(c => [c.clip, +c.at.toFixed(2), +c.gain.toFixed(2)])
  })
  A.listen = () => {
    const a = ac.createAnalyser()
    a.fftSize = 8192
    out.connect(a)
    const d = new Float32Array(8192)
    return () => {
      a.getFloatTimeDomainData(d)
      let s = 0
      for (const v of d) s += v * v
      return Math.sqrt(s / 8192)
    }
  }
}
