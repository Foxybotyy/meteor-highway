import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

process.chdir(path.dirname(fileURLToPath(import.meta.url)))
const version = JSON.parse(fs.readFileSync('package.json')).version.replace(/\.0$/, '')

const quiet = {
  name: 'quiet',
  setup: b =>
    b.onLoad({ filter: /\.mp3$/ }, a => (fs.existsSync(a.path) ? undefined : { contents: "export default ''", loader: 'js' }))
}
const find = {
  name: 'find',
  setup: b => b.onResolve({ filter: /\.mp3$/ }, a => ({ path: path.resolve(a.resolveDir, a.path) }))
}

const out = await esbuild.build({
  absWorkingDir: process.cwd(),
  plugins: [find, quiet],
  bundle: true,
  entryPoints: ['main.js'],
  target: 'es2022',
  format: 'esm',
  minify: !process.argv.includes('--dev'),
  write: false,
  legalComments: 'inline',
  loader: { '.jpg': 'dataurl', '.mp3': 'dataurl' },
  define: { BUILD: JSON.stringify(version) }
})

const code = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'),
  notice = '<!--\n' + fs.readFileSync('licenses/three.js.txt', 'utf8').replaceAll('--', '—') + '\n--></head>'

const page = fs
  .readFileSync('index.html', 'utf8')
  .replaceAll('VERSION', version)
  .replace('/*CSS*/', () => fs.readFileSync('studio.css', 'utf8'))
  .replace('</head>', () => notice)
  .replace('/*CODE*/', () => code)

fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync('dist/studio.html', page)

const walk = page
  .replace('<body>', '<body data-player>')
  .replace(/<title>.*?<\/title>/, '<title>Mesa Highway</title>')
  .replace('<span>Aether Studio ' + version + '</span><br>', '')

fs.writeFileSync('dist/index.html', walk)
console.log('Aether', version, Math.round(page.length / 1024) + ' KiB')
if (!fs.existsSync('shower/sounds')) console.log('Built without sound. Meteor-Highway.html has the sound in it.')
