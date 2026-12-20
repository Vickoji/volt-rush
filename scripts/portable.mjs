// Run after Vite. Inline the single game bundle so file:// needs no module requests.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const dist = resolve(root, process.argv[2] ?? 'dist')
const read = (file) => readFileSync(resolve(dist, file), 'utf8')
const types = { '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
function embed(file) {
  const type = types[extname(file)]
  if (!type) throw new Error('Unsupported asset ' + file)
  const data = readFileSync(resolve(dist, file)).toString('base64')
  return `data:${type};base64,${data}`
}

let notices = read('notices.txt')
for (const name of [
  '@fontsource/bangers',
  '@fontsource/barlow-condensed',
  '@fontsource-variable/space-grotesk',
]) {
  const license = readFileSync(resolve(root, 'node_modules', name, 'LICENSE'), 'utf8')
  if (!notices.includes(license.trim())) notices += `\n## ${name}\n\n${license}\n`
}

writeFileSync(resolve(dist, 'notices.txt'), notices)
const html = read('index.html')
if (html.includes('rel="modulepreload"'))
  throw new Error('Portable build requires one JavaScript bundle')
const page = html
  .replace(
    '</body>',
    () =>
      `<script type="text/plain" id="licenses">${notices.replace(/<\/script/gi, '<\\/script')}</script></body>`,
  )
  .replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, file) => {
    const css = read(file).replace(
      /url\((['"]?)(?!data:)([^'")]+)\1\)/g,
      (_, quote, url) => `url("${embed(resolve(dist, dirname(file), url))}")`,
    )
    return `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`
  })
  .replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, file) => {
    const js = read(file).replace(/<\/script/gi, '<\\/script')
    return `<script type="module">${js}</script>`
  })
  // Public art appears in both the HTML and the compiled game (Image.src).
  .replace(/\.\/(?:art\/[\w.-]+\.(?:webp|svg)|bolt\.svg)/g, embed)
writeFileSync(resolve(dist, 'Volt-Rush.html'), page)
console.log('Saved offline game to ' + resolve(dist, 'Volt-Rush.html'))
