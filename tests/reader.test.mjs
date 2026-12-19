import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cleanURL, csv, dueItems, manuscript, markdown, sameClip, schedule } from '../extension/core.js'
import { sample } from '../extension/sample.js'

const clip = {
  title: sample.title, url: '', index: 0, quote: sample.blocks[0].term, context: sample.blocks[0].text,
  word: sample.blocks[0].word, created: 0, level: 0, sample: true, history: [], offset: sample.blocks[0].text.indexOf(sample.blocks[0].term)
}

test('仅手动激活当前标签，本机通信须额外授权', () => {
  const m = JSON.parse(readFileSync(new URL('../extension/manifest.json', import.meta.url)))
  assert.deepEqual(m.permissions.sort(), ['activeTab', 'scripting', 'storage'])
  assert.deepEqual(m.optional_permissions, ['nativeMessaging'])
  for (const key of ['host_permissions', 'optional_host_permissions', 'content_scripts', 'background', 'externally_connectable', 'key'])
    assert.ok(!(key in m))
  assert.match(m.content_security_policy.extension_pages, /connect-src 'none'/)
})

test('去除来源查询参数和锚点，拒绝账号和其他协议', () => {
  assert.equal(cleanURL('https://example.org/path?p=1#x'), 'https://example.org/path')
  for (const s of ['javascript:void(0)', 'file:///a', 'https://a@example.org', 'data:,', undefined, 'bad'])
    assert.equal(cleanURL(s), '')
})

test('离线每段都有可以点开的术语、译文、例句和两轮细读', () => {
  assert.ok(sample.blocks.length >= 8)
  for (const b of sample.blocks) {
    assert.ok(b.text.includes(b.term))
    assert.ok([b.translation, b.first, b.next, b.word.meaning, b.word.usage, b.word.example, b.word.exampleZh].every(s => s.trim()))
    assert.notEqual(b.word.example, b.text)
  }
})

test('文稿以纯文本导入，限制总量、段数、单段长度', () => {
  const doc = manuscript('  测试 ', '# 标题\r\n\r\n<em>text</em>')
  assert.equal(doc.title, '测试')
  assert.deepEqual(doc.blocks, [{ text: '标题', heading: true }, { text: '<em>text</em>', heading: false }])
  for (const s of [' ', '\0a', '行\n'.repeat(1501), '段'.repeat(12001), '行'.repeat(180001)])
    assert.throws(() => manuscript('稿', s))
})

test('重复收藏保持位置，不把不同来源或同段第二次出现的词合并', () => {
  assert.ok(sameClip(clip, { ...clip, note: '新笔记' }))
  for (const key of ['url', 'context', 'index', 'offset', 'title', 'sample', 'quote'])
    assert.equal(sameClip(clip, { ...clip, [key]: null }), false)
})

test('次日开始，每次最多三条，记住后间隔延长，忘记后重置', () => {
  const day = 86400000
  let item = schedule(clip, 'again', 0)
  assert.equal(dueItems([item], day - 1).length, 0)
  assert.equal(dueItems(Array(4).fill(item), day).length, 3)
  for (const n of [3, 7, 14, 30, 30]) {
    item = schedule(item, 'known', 0)
    assert.equal(item.due, n * day)
  }
  assert.equal(schedule(item, 'again', 0).due, day)
})

test('导出保留笔记与问答，处理公式前缀、双引号、图片引用和标签', () => {
  const item = { ...clip, note: '  =1+"2"', title: '![a](b) <img>', history: [{ question: '这一句', answer: '一个细节' }] }
  const table = csv([item])
  assert.ok(table.includes(`"'  =1+""2"""`))
  assert.ok(table.includes('一个细节'))
  const md = markdown([item])
  assert.ok(!md.includes('![a](b)') && !md.includes('<img>'))
  assert.ok(md.includes('一个细节') && md.includes('显露出来'))
})
