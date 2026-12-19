// Build a fresh unpacked extension from a fixed list. Never walk the working tree.
import { copyFileSync, constants, lstatSync, mkdirSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const files = ['manifest.json', 'popup.html', 'popup.js', 'reader.html', 'reader.js',
  'style.css', 'ui.js', 'core.js', 'sample.js', 'book.js', 'desk.js']
const src = join(root, 'extension')
const pkg = JSON.parse(readFileSync(join(root, 'package.json')))
if (!lstatSync(src).isDirectory()) throw Error('extension must be a directory')
for (const file of files) {
  const path = join(src, file)
  if (!lstatSync(path).isFile()) throw Error('Unexpected file type: ' + file)
  if (file.endsWith('.js')) execFileSync(process.execPath, ['--check', path])
}
if (JSON.parse(readFileSync(join(src, 'manifest.json'))).version !== pkg.version) throw Error('Version mismatch')
const out = join(root, 'dist')
try { mkdirSync(out) } catch (e) { if (e.code !== 'EEXIST') throw e }
if (!lstatSync(out).isDirectory()) throw Error('Invalid output directory')
const target = join(out, 'extension')
try { mkdirSync(target) } catch { throw Error('请先移走旧的 dist/extension，再重新构建。') }
for (const file of files) copyFileSync(join(src, file), join(target, file), constants.COPYFILE_EXCL)
console.log('已生成 dist/extension，共 ' + files.length + ' 个文件。')
