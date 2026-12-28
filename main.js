import * as T from 'three'
import { installUmbra, setSunRadius } from './engine/umbra'
import { group } from './engine/model'
import { duskSky } from './engine/sky'
import { pipeline } from './engine/pipeline'
import { finishBakes } from './engine/surfaces'
import { probes } from './engine/probes'
import { walking } from './engine/walk'
import { station, places } from './station/index'
import { studio } from './engine/studio'
import { shower } from './shower/show'
import { sounds } from './shower/sound'

const page = '<!doctype html>\n' + document.documentElement.outerHTML
installUmbra()
const cold = new URLSearchParams(location.search).has('cold')
if (cold)
  T.ShaderChunk.opaque_fragment =
    `outgoingLight*=${(1 + Math.random() * 1e-4).toFixed(9)};\n` + T.ShaderChunk.opaque_fragment
const canvas = document.getElementById('view')

const sorry = t => {
  document.getElementById('phase').textContent = t
  document.body.classList.add('failed')
}

let renderer

try {
  renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
} catch (e) {
  sorry('This scene needs WebGL 2. Try a current version of Chrome, Edge, Firefox or Safari.')
  throw e
}

canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault()
  const b = document.getElementById('hint')
  b.textContent = 'The graphics were interrupted. Reload the page to carry on.'
  b.classList.add('stay')
})

renderer.outputColorSpace = T.SRGBColorSpace
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.info.autoReset = false
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(45, 1.6, 0.08, 2400)
cam.rotation.order = 'YXZ'
const small = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('small')

const A = (window.Aether = {
  small,
  version: BUILD,
  page,
  canvas,
  renderer,
  scene,
  cam,
  cfg: {},
  settings: [],
  props: new Map(),
  places,
  gpuTargets: new Set(),
  time: 0,
  playing: false,
  sunDirty: true
})

A.object = (name, type, x, y, z, ry = 0) => {
  const g = group(scene, name, x, y, z, ry)
  g.body = group(g, name)
  g.userData = { class: type }
  A.props.set(name, g)
  return g
}

const began = performance.now()
A.marks = []

const phase = async t => {
  A.marks.push([t, Math.round(performance.now() - began)])
  document.getElementById('phase').textContent = t
  await new Promise(r => setTimeout(r, 20))
}

async function open() {
  await phase('Painting the evening sky')
  const light = duskSky(A)
  pipeline(A)
  await phase('Building the highway')
  station(A)
  shower(A)
  sounds(A)
  await finishBakes(renderer)
  await A.develop?.()
  for (const [, ...rows] of A.settings) for (const [key, , , , , value] of rows) A.cfg[key] = value
  A.defaults = { ...A.cfg }
  for (const g of A.props.values())
    g.userData.home = [...g.position.toArray(), ...g.rotation.toArray().slice(0, 3), ...g.scale.toArray()]
  A.light = () => {
    light(A.cfg)
    A.sun.shadow.needsUpdate = true
    A.probeSoon?.()
  }
  let shadowTurn = 0
  A.beforeDraw = () => {
    A.stepShow(A.showDt || 0)
    A.showDt = 0
    A.stepSound()
    A.lamps(A.cfg)
    for (const f of A.nearby) f(cam.position)
    if (A.sunDirty) {
      A.sunDirty = false
      scene.updateMatrixWorld()
      A.sun.shadow.needsUpdate = true
      A.yardSpot.shadow.needsUpdate = true
      A.shopLights.forEach(l => (l.shadow.needsUpdate = true))
      A.canopySpots[shadowTurn++ % 2].shadow.needsUpdate = true
      if (shadowTurn < 4) A.sunDirty = true
    }
    A.mirrorPass()
  }
  setSunRadius(A.sun, 260)
  A.light()
  walking(A)
  await phase('Setting up reflections')
  probes(A)
  await studio(A, phase)
}

open().catch(e => {
  console.error('FAIL', e)
  document.getElementById('phase').textContent = 'Aether could not start: ' + e.message
  document.body.classList.add('failed')
})
