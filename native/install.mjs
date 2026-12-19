import { closeSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'

const name = 'org.shudu.open'
function requireSafe(ok, message) {
  if (!ok) throw new Error(message)
}

function validateDirectory(dir) {
  const info = lstatSync(dir)
  requireSafe(info.isDirectory() && info.uid === process.getuid() && (info.mode & 0o022) === 0,
    '目录须归当前用户所有，不能是链接，也不能允许其他用户写入。')
}

function setup(args) {
  const [action, id, raw] = args
  requireSafe(['linux', 'darwin'].includes(process.platform) && Number(process.versions.node.split('.')[0]) >= 22,
    '需要 macOS 或 Linux 和 Node.js 22 及以上版本。')
  requireSafe(args.length === 3 && ['install', 'uninstall'].includes(action) && /^[a-p]{32}$/.test(id),
    '用法为 node native/install.mjs install|uninstall <扩展 ID> <NativeMessagingHosts 绝对目录>')
  requireSafe(isAbsolute(raw) && basename(raw) === 'NativeMessagingHosts' &&
    !raw.split('/').some(part => part === '..' || part === '.') && !/[\x00-\x1f]/.test(raw),
    '请提供以 NativeMessagingHosts 结尾的绝对目录。')
  const dir = resolve(raw)
  const parent = dirname(dir)
  requireSafe(realpathSync(parent) === parent, '上级目录包含链接，请直接指定真实路径。')
  validateDirectory(parent)
  if (action === 'install') {
    try { mkdirSync(dir, { mode: 0o700 }) } catch (err) { if (err.code !== 'EEXIST') throw err }
  }
  validateDirectory(dir)

  const node = realpathSync(process.execPath)
  requireSafe(!/\s/.test(node) && Buffer.byteLength(node) < 120, '请使用较短且不含空白的 Node.js 路径。')
  const hostPath = join(dir, name + '.mjs')
  const manifestPath = join(dir, name + '.json')
  const host = '#!' + node + '\n' + readFileSync(new URL('./host.mjs', import.meta.url), 'utf8')
  const manifest = JSON.stringify({
    name, description: 'Shudu Open', path: hostPath, type: 'stdio',
    allowed_origins: ['chrome-extension://' + id + '/']
  }, null, 2) + '\n'
  const files = [[hostPath, host, 0o700], [manifestPath, manifest, 0o600]]

  if (action === 'install') {
    const created = []
    try {
      for (const [file, text, mode] of files) {
        const fd = openSync(file, 'wx', mode)
        created.push(file)
        try { writeFileSync(fd, text) } finally { closeSync(fd) }
      }
    } catch (err) {
      for (const file of created.reverse()) unlinkSync(file)
      throw err
    }
    console.log('已安装舒读本机助手，请配置本机的 assistant.json。')
  } else {
    for (const [file, text] of files) {
      const info = lstatSync(file)
      requireSafe(info.isFile() && info.uid === process.getuid() && info.size === Buffer.byteLength(text) &&
        readFileSync(file, 'utf8') === text, '文件与当前版本或扩展 ID 不符，已保留所有文件。')
    }
    for (const [file] of files.reverse()) unlinkSync(file)
    console.log('已卸载舒读本机助手，保留了本机配置。')
  }
}

try {
  setup(process.argv.slice(2))
} catch (err) {
  console.error(err.code === 'EEXIST' ? '同名文件已存在，未覆盖。' :
    err.code ? '操作失败，请核对目录、文件和权限。' : err.message)
  process.exitCode = 1
}
