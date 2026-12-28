import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { steady } from './engine/visitor.js'

const file = fileURLToPath(import.meta.url),
  here = path.dirname(file),
  part = process.argv[2],
  PARTS = ['mouse', 'edit', 'shower', 'visit', 'phone']

if (!part) {
  const codes = await Promise.all(
    PARTS.map(
      p =>
        new Promise(r => {
          let text = ''
          const c = spawn(process.execPath, [file, p])
          c.stdout.on('data', d => (text += d))
          c.stderr.on('data', d => (text += d))
          c.on('close', code => {
            console.log(text.trimEnd())
            r(code)
          })
        })
    )
  )
  const bad = PARTS.filter((p, i) => codes[i])
  console.log(bad.length ? 'FAILED: ' + bad.join(', ') : 'All parts passed')
  process.exit(bad.length ? 1 : 0)
}

let passed = 0

const ok = (name, value, detail = '') => {
  assert(value, name + ' ' + detail)
  passed++
  console.log('  ok', name, detail)
}

const done = () => console.log('  ' + passed + ' checks passed')

if (part === 'mouse') {
  console.log('Mouse filter')
  const play = list => {
    const s = steady()
    s.reset()
    let sum = 0,
      most = 0
    for (const x of list) {
      const m = s.take(x, 0)
      if (m) {
        sum += m[0]
        most = Math.max(most, Math.abs(m[0]))
      }
    }
    return { sum, most }
  }
  const slow = Array(60).fill(4),
    spiked = [...slow]
  spiked[20] = 870
  spiked[41] = -1240
  ok(
    'ignores lone false jumps',
    Math.abs(play(spiked).sum - play(slow).sum) <= 9,
    `turned ${play(spiked).sum} px, ${play(slow).sum} without the jumps`
  )
  const pair = [...slow]
  pair[30] = 900
  pair[31] = -900
  ok('ignores a jump and its rebound', Math.abs(play(pair).sum - play(slow).sum) <= 9)
  const flick = [3, 8, 20, 45, 80, 120, 140, 130, 90, 50, 20, 6],
    real = flick.slice(2).reduce((a, b) => a + b)
  ok(
    'keeps a real flick',
    play(flick).sum > real * 0.8,
    `${Math.round((play(flick).sum / real) * 100)}% of it`
  )
  ok('drops the first events after capture', play([700, -300, 5, 5]).sum === 10)
  done()
  process.exit(0)
}

const version = JSON.parse(fs.readFileSync(path.join(here, 'package.json'))).version.replace(/\.0$/, '')
const editor = pathToFileURL(path.join(here, 'dist', 'studio.html')).href,
  walk = pathToFileURL(path.join(here, 'dist', 'index.html')).href

const chrome =
  process.env.CHROME
  || [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome'
  ].find(fs.existsSync)

assert(chrome, 'Install Google Chrome or set CHROME')
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aether92-')),
  port = 9800 + PARTS.indexOf(part) * 50 + Math.floor(Math.random() * 50)

const browser = spawn(
  chrome,
  [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + dir,
    '--enable-gpu',
    '--no-first-run',
    '--allow-file-access-from-files',
    '--window-size=1280,760',
    'about:blank'
  ],
  { stdio: 'ignore' }
)

const wait = ms => new Promise(r => setTimeout(r, ms)),
  errors = [],
  calls = new Map()
let id = 0,
  ws

const finish = async code => {
  try {
    ws?.send(JSON.stringify({ id: ++id, method: 'Browser.close' }))
  } catch {}
  await wait(400)
  browser.kill()
  await wait(200)
  try {
    fs.rmSync(dir, { recursive: true, force: true })
  } catch {}
  process.exit(code)
}

const guard = setTimeout(() => {
  console.error('Timed out')
  finish(1)
}, 90000)

const send = (method, params = {}) =>
  new Promise(r => {
    calls.set(++id, r)
    ws.send(JSON.stringify({ id, method, params }))
  })

const run = async code => {
  const r = await send('Runtime.evaluate', {
    expression: code,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true
  })
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result.value
}

const open = async url => {
  const t = Date.now()
  await send('Page.navigate', { url })
  for (let i = 0; i < 300; i++) {
    await wait(150)
    const s = await run(
      'window.Aether?.ready?1:document.body?.classList.contains("failed")?document.getElementById("phase").textContent:0'
    ).catch(() => 0)
    if (s === 1) return ((Date.now() - t) / 1000).toFixed(1) + ' s'
    if (s) throw Error(s)
  }
  throw Error('Did not start')
}

const mouse = (type, x, y, o = {}) =>
  send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button: 'left',
    buttons: type === 'mouseReleased' ? 0 : 1,
    clickCount: 1,
    ...o
  })

const drag = async (a, b, o) => {
  await mouse('mousePressed', ...a, o)
  for (let i = 1; i <= 6; i++)
    await mouse('mouseMoved', a[0] + ((b[0] - a[0]) * i) / 6, a[1] + ((b[1] - a[1]) * i) / 6, o)
  await mouse('mouseReleased', ...b, o)
}

const key = async (code, k, ms = 30, modifiers = 0) => {
  const p = {
    code,
    key: k,
    modifiers,
    windowsVirtualKeyCode: k.length === 1 ? k.toUpperCase().charCodeAt(0) : code === 'Escape' ? 27 : 0
  }
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...p })
  await wait(ms)
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...p })
}

const pos = n => run(`Aether.props.get('${n}').position.toArray()`),
  cam = () => run('Aether.cam.position.toArray()'),
  near = (a, b, e = 1e-3) => a.every((v, i) => Math.abs(v - b[i]) < e),
  flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])

const centre = q =>
  run(
    `(()=>{const r=document.querySelector(${JSON.stringify(q)}).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`
  )

const GO = n => `Aether.go(Aether.places.findIndex(p=>p[0]==='${n}'))`

const clean = async () => {
  const gl = await run('Aether.renderer.getContext().getError()')
  ok('no errors', gl === 0 && !errors.length, errors.join('\n'))
}

const light = () =>
  run(
    `(()=>{const A=Aether;A.draw(.016);const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d');x.drawImage(A.canvas,0,0,32,32);const d=x.getImageData(0,0,32,32).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]+d[i+1]+d[i+2];return s/3072})()`
  )

const REACH = `(()=>{const A=Aether,p=A.cam.position.clone(),S=.2,key=(i,j)=>i+','+j,seen=new Set(),q=[[-1.5/S|0,14.4/S|0]];seen.add(key(...q[0]));while(q.length){const [i,j]=q.pop();for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b,k=key(u,v);if(seen.has(k)||Math.hypot(u*S,v*S)>61.9)continue;p.set(u*S,1.6,v*S);A.clear(p);if(Math.hypot(p.x-u*S,p.z-v*S)>.07)continue;seen.add(k);q.push([u,v])}}
 const by=(x,z,r=1.1)=>{for(const k of seen){const [i,j]=k.split(',');if(Math.hypot(i*S-x,j*S-z)<r)return true}return false};return {cells:seen.size,places:[...document.getElementById('travel').options].map(o=>{A.go(o.value);const c=A.cam.position;return [o.text,by(c.x,c.z,.3)]}),counter:by(-4.7,-13.9,.6),coolers:by(4.45,-16.4,.6),aisle:by(1.7,-14.4,.5)}})()`

try {
  for (let i = 0; i < 60 && !ws; i++) {
    await wait(150)
    try {
      ws = new WebSocket(
        (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page')
          .webSocketDebuggerUrl
      )
    } catch {}
  }
  await new Promise(r => (ws.onopen = r))
  ws.onmessage = e => {
    const m = JSON.parse(e.data)
    if (m.id) {
      calls.get(m.id)?.(m.result || { result: {}, exceptionDetails: { text: m.error?.message } })
      calls.delete(m.id)
    }
    if (m.method === 'Runtime.exceptionThrown')
      errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
      errors.push(
        m.params.args
          .map(a => a.value || a.description)
          .join(' ')
          .slice(0, 400)
      )
  }
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await send('Page.bringToFront')
  if (part === 'edit') {
    console.log('Editor')
    ok('opens in Edit mode', true, await open(editor + '?quick'))
    ok('is not playing', await run('!Aether.playing'))
    await run('Aether.show.playing=false;' + GO('The pickup'))
    await wait(300)
    const p = await run(
      `(()=>{const g=Aether.props.get('Pickup'),r=document.getElementById('view').getBoundingClientRect(),v=g.position.clone();v.y+=.8;v.project(Aether.cam);return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]})()`
    )
    await mouse('mousePressed', ...p)
    await mouse('mouseReleased', ...p)
    ok('click selects a prop', (await run('document.querySelector(".row.on span").textContent')) === 'Pickup')
    const before = await pos('Pickup')
    await drag(p, [p[0] - 90, p[1] + 14], { modifiers: 8 })
    const moved = await pos('Pickup')
    ok(
      'Shift-drag moves it by a sane amount',
      flat(moved, before) > 0.2 && flat(moved, before) < 8 && moved[1] === before[1],
      flat(moved, before).toFixed(2) + ' m'
    )
    await key('KeyZ', 'z', 30, 2)
    ok('undo restores it', near(await pos('Pickup'), before, 1e-4))
    await key('KeyZ', 'z', 30, 10)
    ok('redo moves it again', near(await pos('Pickup'), moved, 1e-4))
    await run(
      `document.querySelector('[data-tab="1"]').click();const s=document.getElementById('set-yardLight');s.dispatchEvent(new PointerEvent('pointerdown'));s.value=.4;s.dispatchEvent(new Event('input'))`
    )
    ok('sliders change the scene', (await run('Aether.cfg.yardLight')) === 0.4)
    await run(GO('Shop window'))
    const view = await cam()
    await key('KeyS', 's', 30, 2)
    ok('saves on the device', await run('!!localStorage.getItem("aether-9.2-mesa-highway")'))
    await run('document.getElementById("play").click()')
    ok('Play starts at walking height', Math.abs((await cam())[1] - 1.66) < 0.5)
    const a = await cam()
    await key('KeyW', 'w', 900)
    ok('walks forward', flat(await cam(), a) > 0.4, flat(await cam(), a).toFixed(2) + ' m')
    await key('Escape', 'Escape')
    ok('Esc returns to the same view', near(await cam(), view, 1e-6) && !(await run('Aether.playing')))
    ok(
      'scene file round trip',
      await run(
        `(()=>{const s=JSON.stringify(Aether.snapshot());Aether.restore(JSON.parse(s));return JSON.stringify(Aether.snapshot())===s})()`
      )
    )
    ok(
      'rejects foreign files',
      await run(
        `(()=>{const s=JSON.stringify(Aether.snapshot());try{Aether.restore({version:9.1,scene:'mesa-walk',objects:{},settings:{}});return false}catch{return s===JSON.stringify(Aether.snapshot())}})()`
      )
    )
    fs.writeFileSync(path.join(dir, 'game.html'), await run('Aether.playable()'))
    await open(editor + '?quick')
    ok('reopening keeps the moved truck', near(await pos('Pickup'), moved))
    ok('and the light', (await run('Aether.cfg.yardLight')) === 0.4)
    ok('and the view', near(await cam(), view))
    await open(pathToFileURL(path.join(dir, 'game.html')).href + '?quick')
    ok(
      'the exported page carries the edits',
      (await run('Aether.playing')) && near(await pos('Pickup'), moved)
    )
    await clean()
  }
  if (part === 'shower') {
    console.log('Meteor shower')
    await open(editor + '?fresh')
    ok('starts by itself', await run('Aether.show.playing&&!Aether.playing'))
    const t0 = await run('Aether.show.t')
    await wait(600)
    ok('the clock runs', (await run('Aether.show.t')) > t0 + 0.3)
    await run('document.activeElement?.blur()')
    await key('Space', ' ')
    const p0 = await run('Aether.show.t')
    await wait(300)
    ok('Space pauses it', (await run('Aether.show.t')) === p0 && !(await run('Aether.show.playing')))
    await run(`{const s=document.getElementById('scrub');s.value=34.6;s.dispatchEvent(new Event('input'))}`)
    ok('the time bar moves it', Math.abs((await run('Aether.show.t')) - 34.6) < 0.02)
    const still = () =>
      run(
        `(()=>{const A=Aether;A.manual=true;A.time=5;A.go(0);A.stepShow(0);const l=[];A.scene.traverse(o=>{if(/^(Impact cloud|Crater|Crater fire|Dust wave)$/.test(o.name)&&o.visible)l.push(o.name+o.position.toArray().map(v=>v.toFixed(3)))});A.manual=false;return l.sort().join()+A.skyfire.intensity.toFixed(4)})()`
      )
    const s1 = await still()
    await run('Aether.seekShow(70)')
    await wait(100)
    await run('Aether.seekShow(5)')
    await wait(100)
    await run('Aether.seekShow(34.6)')
    ok('it runs backwards to the same picture', (await still()) === s1)
    const lit = await run(
      `(()=>{const A=Aether;A.seekShow(2);A.stepShow(0);const a=A.skyfire.intensity;A.seekShow(34.1);A.stepShow(0);return [a,A.skyfire.intensity]})()`
    )
    ok(
      'the impact lights the scene',
      lit[1] > 1 && lit[1] > lit[0] * 4,
      lit.map(v => v.toFixed(2)).join(' to ')
    )
    const glass = await run(
      `(()=>{const A=Aether,g=A.scene.getObjectByName('Shop glass'),b=A.props.get('Trash can 1').body;const s=t=>{A.seekShow(t);A.stepShow(0);A.scene.updateMatrixWorld();return b.position.length()+b.rotation.x+b.rotation.z};return [!!g,s(30),s(38),s(30)]})()`
    )
    ok(
      'the shock wave reaches the station, and rewinds',
      glass[0] && glass[1] === glass[3] && glass[2] !== glass[1]
    )
    await run(
      `Aether.show.playing=true;Aether.seekShow(5);${GO('High over the road')};document.getElementById("call").click()`
    )
    await wait(250)
    const hit = await run(
      `(()=>{const A=Aether,r=document.getElementById('view').getBoundingClientRect(),v=A.cam.position.clone().set(-105,A.land(-105,120),120).project(A.cam);return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height]})()`
    )
    await mouse('mousePressed', ...hit)
    await mouse('mouseReleased', ...hit)
    await wait(150)
    const got = await run('Aether.show.strikes.map(s=>[s.to.x,s.to.z])')
    ok(
      'a click calls a meteor to that spot',
      got.length === 1 && Math.hypot(got[0][0] + 105, got[0][1] - 120) < 12,
      got.map(p => p.map(v => v.toFixed(0)).join(', ')).join()
        + ' '
        + (await run('document.getElementById("hint").textContent'))
    )
    ok('the station is protected', /away from the station/.test(await run('Aether.strike(0,0)')))
    ok(
      'one spot is not hit twice at once',
      /already/.test(
        await run('(()=>{const s=Aether.show.strikes[0];return Aether.strike(s.to.x,s.to.z)})()')
      )
    )
    await run('Aether.seekShow(Aether.show.strikes[0].t+1)')
    await wait(200)
    ok(
      'it leaves a crater',
      (await run(
        `(()=>{let n=0;Aether.scene.traverse(o=>{if(o.name==='Crater'&&o.visible)n++});return n})()`
      )) >= 1
    )
    await run('Aether.cfg.trailSmoke=1.7;Aether.save()')
    const saved = await run('JSON.stringify([Aether.snapshot().strikes,Aether.cfg.trailSmoke])')
    await run('Aether.show.playing=true;Aether.go(0);Aether.seekShow(33)')
    await run('document.getElementById("sound2").click()')
    for (let i = 0; i < 60 && !(await run('Aether.soundState().cues.length')); i++) await wait(100)
    const s = await run('Aether.soundState()')
    ok('sound starts', s.on && s.context === 'running', s.cues.length + ' sounds planned')
    const boom = s.cues
      .filter(c => c[0] === 'blast')
      .map(c => c[1])
      .find(t => Math.abs(t - 34.5) < 1)
    ok('the close blast is heard after it is seen', boom > 34.25, 'at ' + boom + ' s, flash at 34 s')
    await run('window.level=Aether.listen();Aether.seekShow(34.4)')
    let loud = 0
    for (let i = 0; i < 14; i++) {
      await wait(100)
      loud = Math.max(loud, await run('level()'))
    }
    const sound = fs.existsSync(path.join(here, 'shower/sounds'))
    if (sound) ok('and is loud', loud > 0.08, loud.toFixed(2))
    await run('Aether.show.playing=false')
    await wait(700)
    const hush = await run('level()')
    if (sound) ok('pausing hushes it', hush < loud * 0.25, hush.toFixed(3))
    await run('Aether.show.playing=true;Aether.setStrikes([]);Aether.seekShow(77.5)')
    await wait(1500)
    const wrap = await run('Aether.show.t')
    ok('it starts over at the end', wrap < 10, wrap.toFixed(1) + ' s')
    await open(editor + '?quick')
    ok(
      'reopening keeps called meteors and settings',
      (await run('JSON.stringify([Aether.snapshot().strikes,Aether.cfg.trailSmoke])')) === saved
    )
    await clean()
  }
  if (part === 'visit') {
    console.log('Visitor page')
    ok('loads on a first visit', true, await open(walk + '?cold'))
    ok(
      'shows the start screen',
      await run('document.body.classList.contains("visiting")&&!document.body.classList.contains("started")')
    )
    const at = await cam()
    await key('KeyD', 'd', 500)
    ok('nobody moves before Walk in', near(await cam(), at, 0.02))
    const e = await centre('#enter')
    await mouse('mousePressed', ...e)
    await mouse('mouseReleased', ...e)
    await wait(500)
    ok('Walk in starts it', await run('document.body.classList.contains("started")'))
    const real = await run('document.pointerLockElement===Aether.canvas')
    if (!real)
      await run(
        `Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>Aether.canvas});document.dispatchEvent(new Event('pointerlockchange'))`
      )
    ok(
      'the mouse is captured',
      await run('document.body.classList.contains("locked")'),
      real ? '' : '(simulated: this browser has no window)'
    )
    await run(
      `window.outside=0;addEventListener('pointermove',e=>{if(e.isTrusted){window.outside++;e.stopImmediatePropagation()}},true)`
    )
    const spin = await run(
      `(async()=>{const c=Aether.cam,s=c.rotation.y;for(let i=0;i<50;i++){Aether.canvas.dispatchEvent(new PointerEvent('pointermove',{movementX:i===20?950:i===33?-1300:i%2?2:-2,movementY:0,pointerId:1,bubbles:true}));await new Promise(requestAnimationFrame)}return Math.abs(c.rotation.y-s)*57.3})()`
    )
    ok('false mouse jumps do not turn the view', spin < 2, spin.toFixed(2) + ' degrees')
    const turned = await run(
      `(async()=>{const c=Aether.cam,s=c.rotation.y;for(let i=0;i<30;i++){Aether.canvas.dispatchEvent(new PointerEvent('pointermove',{movementX:12,movementY:0,pointerId:1,bubbles:true}));await new Promise(requestAnimationFrame)}await new Promise(r=>setTimeout(r,400));const a=c.rotation.y;await new Promise(r=>setTimeout(r,500));return [(s-a)*57.3,Math.abs(c.rotation.y-a)*57.3]})()`
    )
    ok(
      'a real move turns it, then it stays still',
      turned[0] > 25 && turned[0] < 45 && turned[1] < 0.1,
      turned.map(v => v.toFixed(1)).join(' then ') + ' degrees'
    )
    console.log('     real mouse events kept out:', await run('window.outside'))
    const a = await cam()
    await key('KeyW', 'w', 900)
    ok('walks', flat(await cam(), a) > 0.5, flat(await cam(), a).toFixed(2) + ' m')
    const r = await run(REACH)
    ok(
      'every camera spot can be walked to',
      r.places.every(p => p[1]),
      r.places
        .filter(p => !p[1])
        .map(p => p[0])
        .join(', ')
    )
    ok(
      'the shop is open: counter, aisle and coolers',
      r.counter && r.aisle && r.coolers,
      r.cells + ' cells reachable'
    )
    const wall = await run(
      `(()=>{const c=Aether.cam;c.position.set(-.8,1.66,-9);c.rotation.y=0;for(let i=0;i<240;i++)Aether.walk(1/60,0,-1,true);return c.position.z})()`
    )
    ok('walls stop you', wall > -11.4, 'at ' + wall.toFixed(2))
    const props = await run(
      `(()=>{const A=Aether,c=A.cam,bad=[];for(const [n,g] of A.props){if(!/^Pump|^Pickup|^Fuel tanker|^Bench|^Ice box|^Trash/.test(n))continue;const p=g.position;for(let k=0;k<8;k++){const w=k*Math.PI/4;c.position.set(p.x+7*Math.sin(w),1.6,p.z+7*Math.cos(w));A.clear(c.position);c.rotation.y=w;let hit=9;for(let i=0;i<120;i++){A.walk(1/60,0,-1,true);hit=Math.min(hit,Math.hypot(c.position.x-p.x,c.position.z-p.z))}if(hit<.25)bad.push(n)}A.stopWalk()}return [...new Set(bad)]})()`
    )
    ok('solid props cannot be walked through', !props.length, props.join(', '))
    await run('document.getElementById("sound").click()')
    await wait(300)
    ok('sound switches on', (await run('document.getElementById("sound").textContent')) === 'Sound on')
    await run('Aether.go(0)')
    await wait(400)
    const b = await light()
    ok('the picture is lit', b > 12 && b < 200, b.toFixed(0) + ' of 255')
    await clean()
  }
  if (part === 'phone') {
    console.log('Phone, 390 x 780')
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 780,
      deviceScaleFactor: 3,
      mobile: true
    })
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    ok('loads', true, await open(walk))
    ok('uses the phone settings', await run('Aether.small'))
    const touch = (type, ...pts) =>
        send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }),
      e = await centre('#enter')
    await touch('touchStart', [...e, 0])
    await touch('touchEnd')
    await wait(400)
    ok('Walk in works by touch', await run('document.body.classList.contains("started")'))
    const b = await light()
    ok('the picture is not black', b > 10, b.toFixed(0) + ' of 255')
    const a = await cam()
    await touch('touchStart', [90, 600, 1])
    await touch('touchMove', [90, 540, 1])
    await wait(900)
    await touch('touchEnd')
    ok('left thumb walks', flat(await cam(), a) > 0.5, flat(await cam(), a).toFixed(2) + ' m')
    const y = await run('Aether.cam.rotation.y')
    await touch('touchStart', [300, 400, 1])
    for (let i = 1; i < 9; i++) await touch('touchMove', [300 - i * 10, 400, 1])
    await touch('touchEnd')
    await wait(300)
    ok('right thumb looks', Math.abs((await run('Aether.cam.rotation.y')) - y) > 0.2)
    ok('nothing spills off the screen', await run('document.documentElement.scrollWidth<=innerWidth'))
    ok(
      'controls fit',
      await run(
        `[...document.querySelectorAll('#topbar button,#travel')].every(b=>{const r=b.getBoundingClientRect();return !r.width||r.left>=0&&r.right<=innerWidth})`
      )
    )
    await clean()
  }
  done()
  clearTimeout(guard)
  await finish(0)
} catch (e) {
  console.error('FAILED', e.message, errors.join('\n'))
  clearTimeout(guard)
  await finish(1)
}
