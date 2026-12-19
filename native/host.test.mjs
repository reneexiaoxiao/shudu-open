import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { endianness, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('./host.mjs', import.meta.url))
const installer = fileURLToPath(new URL('./install.mjs', import.meta.url))
const little = endianness() === 'LE'
const translate = { op: 'translate', text: 'The kettle is singing.' }
const id = 'a'.repeat(32)

function frame(request) {
  const data = Buffer.from(JSON.stringify(request))
  const header = Buffer.alloc(4)
  if (little) header.writeUInt32LE(data.length)
  else header.writeUInt32BE(data.length)
  return Buffer.concat([header, data])
}

function fixture(t) {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'shudu-test-')))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const settings = join(home, '.config', 'shudu-open')
  mkdirSync(settings, { recursive: true, mode: 0o700 })
  const file = join(settings, 'assistant.json')
  const dir = join(home, 'NativeMessagingHosts')
  const host = join(dir, 'org.shudu.open.mjs')
  const manifest = join(dir, 'org.shudu.open.json')
  const options = { env: { HOME: home }, cwd: home, timeout: 8000 }
  function config(data) {
    writeFileSync(file, JSON.stringify(data), { mode: 0o600 })
  }
  function install(action, extension = id, target = dir) {
    return spawnSync(process.execPath, [installer, action, extension, target], options).status
  }
  async function send(input, installed = false) {
    const child = installed ? spawn(host, [], options) : spawn(process.execPath, [source], options)
    const chunks = []
    child.stdout.on('data', chunk => chunks.push(chunk))
    const data = Buffer.isBuffer(input) ? input : frame(input)
    child.stdin.write(data.subarray(0, 2))
    // Chromium can keep the input pipe open while waiting for the reply.
    if (installed) child.stdin.write(data.subarray(2))
    else child.stdin.end(data.subarray(2))
    const [code] = await once(child, 'close')
    assert.equal(code, 0)
    const reply = Buffer.concat(chunks)
    assert.equal(little ? reply.readUInt32LE() : reply.readUInt32BE(), reply.length - 4)
    return JSON.parse(reply.subarray(4))
  }
  function fakeCli(body) {
    const script = join(home, 'fixture.mjs')
    writeFileSync(script, body)
    config({ kind: 'cli', command: process.execPath, args: [script, 'argument with spaces'] })
  }
  return { home, file, dir, host, manifest, config, install, send, fakeCli }
}

test('默认关闭，拒绝宽松权限、相对路径、非回环 HTTP 和链接配置', async t => {
  const f = fixture(t)
  assert.match((await f.send(translate)).error, /请先配置/)
  f.config({ kind: 'api', url: 'http://0.0.0.0', model: 'test' })
  assert.match((await f.send(translate)).error, /权限/)
  f.config({ kind: 'cli', command: 'relative' })
  assert.match((await f.send(translate)).error, /权限/)
  f.fakeCli("console.log(JSON.stringify({translation:'水壶响了。'}))")
  chmodSync(dirname(f.file), 0o777)
  assert.match((await f.send(translate)).error, /权限/)
  chmodSync(dirname(f.file), 0o700)
  chmodSync(f.file, 0o644)
  assert.match((await f.send(translate)).error, /权限/)
  const linked = join(f.home, 'linked.json')
  writeFileSync(linked, readFileSync(f.file), { mode: 0o600 })
  rmSync(f.file)
  symlinkSync(linked, f.file)
  assert.match((await f.send(translate)).error, /权限/)
})

test('拒绝不支持的指令、路径和超长输入，校验本机消息头', async t => {
  const f = fixture(t)
  for (const request of [
    { ...translate, op: 'constructor' }, { ...translate, url: '/' }, { ...translate, path: '/' },
    { ...translate, text: '字'.repeat(12001) }, { ...translate, op: 'word', term: 'x'.repeat(121) },
    { ...translate, op: 'ask', question: '字'.repeat(501) }
  ]) assert.match((await f.send(request)).error, /请求内容/)
  for (const request of [Buffer.alloc(4, 255), frame(translate).subarray(0, 7), Buffer.alloc(4)]) {
    assert.match((await f.send(request)).error, /有效请求/)
  }
})

test('临时安装、按扩展 ID 授权、运行已安装的助手、按原样卸载', async t => {
  const f = fixture(t)
  assert.equal(f.install('install'), 0)
  const manifest = JSON.parse(readFileSync(f.manifest))
  assert.deepEqual(manifest.allowed_origins, ['chrome-extension://' + id + '/'])
  assert.equal(manifest.path, f.host)
  assert.equal(manifest.name, 'org.shudu.open')
  assert.equal(manifest.type, 'stdio')
  assert.equal(f.install('install'), 1)
  f.fakeCli("console.log(JSON.stringify({translation:'水壶响了。'}))")
  assert.deepEqual(await f.send(translate, true), { ok: true, data: { translation: '水壶响了。' } })
  assert.equal(f.install('uninstall', 'b'.repeat(32)), 1)
  assert.equal(f.install('uninstall'), 0)
  assert.ok(!existsSync(f.host) && !existsSync(f.manifest) && existsSync(f.file))
})

test('安装不覆盖，卸载不删除其他文件，拒绝错误目录和链接', t => {
  const f = fixture(t)
  assert.equal(f.install('install', 'BAD'), 1)
  for (const dir of ['NativeMessagingHosts', f.home, f.home + '/../NativeMessagingHosts']) {
    assert.equal(f.install('install', id, dir), 1)
  }
  symlinkSync(f.home, f.dir)
  assert.equal(f.install('install'), 1)
  rmSync(f.dir)
  mkdirSync(f.dir, { mode: 0o700 })
  writeFileSync(f.manifest, 'preserve')
  assert.equal(f.install('install'), 1)
  assert.ok(!existsSync(f.host))
  assert.equal(readFileSync(f.manifest, 'utf8'), 'preserve')
  rmSync(f.manifest)
  assert.equal(f.install('install'), 0)
  writeFileSync(f.host, 'preserve')
  assert.equal(f.install('uninstall'), 1)
  assert.equal(readFileSync(f.host, 'utf8'), 'preserve')
  assert.ok(existsSync(f.manifest))
})

test('CLI 用标准输入传递内容，只送最近三轮，参数不拼接正文', async t => {
  const f = fixture(t)
  f.fakeCli(`
    import { readFileSync } from 'node:fs'
    const { messages } = JSON.parse(readFileSync(0, 'utf8'))
    const { history, question, text } = JSON.parse(messages[1].content)
    if (process.argv.length !== 3 || process.argv[2] !== 'argument with spaces') process.exit(1)
    console.log(JSON.stringify({ answer: [text, question, ...history.map(h => h.answer)].join('|') }))
  `)
  const history = ['一', '二', '三', '四'].map(answer => ({ question: '上一问', answer }))
  const reply = await f.send({ ...translate, op: 'ask', question: '哪三轮？', history })
  assert.deepEqual(reply, { ok: true, data: { answer: translate.text + '|哪三轮？|二|三|四' } })
})

test('失败只返回简短提示，丢弃超量、错误字段和诊断内容', async t => {
  const f = fixture(t)
  for (const source of [
    "console.error('diagnostic-only'); process.exit(1)",
    "console.log('diagnostic-only'.repeat(30000))",
    "console.log(JSON.stringify({translation:'好', extra:'diagnostic-only'}))",
    "console.log('diagnostic-only')"
  ]) {
    f.fakeCli(source)
    const reply = await f.send(translate)
    assert.equal(reply.ok, false)
    assert.ok(reply.error.length < 60 && !reply.error.includes('diagnostic-only'))
  }
})

test('本机兼容 API 返回词卡，拒绝重定向和过大的响应', async t => {
  const f = fixture(t)
  const card = { meaning: '水壶', usage: '名词', example: 'Fill the kettle.', exampleZh: '给水壶加水。' }
  const requests = []
  const server = createServer(async (req, res) => {
    const parts = []
    for await (const chunk of req) parts.push(chunk)
    requests.push({ path: req.url, body: Buffer.concat(parts).toString() })
    if (req.url === '/redirect') return res.writeHead(307, { location: '/chat' }).end()
    if (req.url === '/oversize') res.write(' '.repeat(100 * 1024))
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(card) } }] }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port
  const input = { ...translate, op: 'word', term: 'kettle' }
  f.config({ kind: 'api', url: base + '/chat', model: 'test' })
  assert.deepEqual(await f.send(input), { ok: true, data: card })
  const body = JSON.parse(requests[0].body)
  assert.equal(body.model, 'test')
  assert.deepEqual(JSON.parse(body.messages[1].content), { text: input.text, term: input.term })
  f.config({ kind: 'api', url: base + '/redirect', model: 'test' })
  assert.equal((await f.send(input)).ok, false)
  f.config({ kind: 'api', url: base + '/oversize', model: 'test' })
  assert.equal((await f.send(input)).ok, false)
  assert.deepEqual(requests.map(r => r.path), ['/chat', '/redirect', '/oversize'])
})
