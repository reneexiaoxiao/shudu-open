import { $, el, link, row, button, notice, confirmAction, getClips, putClip, fields } from './ui.js'
import { sameClip, schedule } from './core.js'

export function openBook(main, doc, signal) {
  let mode = doc.sample ? 'flow' : 'plain'
  let connected = false
  let size = 20
  let current, serial = 0, generation = 0, busy = false
  const blocks = doc.blocks
  const panes = []
  const visible = new Set()
  const rail = el('aside')
  rail.setAttribute('aria-label', '摘录与表达')
  const article = el('article')
  const layout = el('div', null, 'layout')
  const tools = el('div', null, 'tools')
  const modes = row()
  const gate = button('启用本机助手', connect)
  const sizes = row(button('字−', () => resize(-2)), button('字＋', () => resize(2)))
  sizes.firstChild.setAttribute('aria-label', '减小字号')
  sizes.lastChild.setAttribute('aria-label', '增大字号')
  const source = doc.sample ? '短篇  /  离线试读' : doc.url ? new URL(doc.url).hostname : '本地文稿'
  const mast = el('div', null, 'title')
  mast.append(el('div', source + '　·　' + blocks.length + ' 段', 'eyebrow'), el('h1', doc.title))
  if (doc.url) mast.append(link('打开原文 ↗', doc.url))
  if (doc.truncated) mast.append(el('p', '部分段落超出长度限制，已截短。请对照原文。'))
  for (const [id, label] of [['plain', '原文'], ['flow', '滚动译读'], ['parallel', '双栏对照']]) {
    const b = button(label, () => changeMode(id))
    if (id === 'parallel') {
      const narrow = matchMedia('(max-width: 999px)')
      const adapt = () => { b.textContent = narrow.matches ? '分段对照' : label }
      narrow.addEventListener('change', adapt, { signal })
      adapt()
    }
    b.dataset.mode = id
    modes.append(b)
  }
  tools.append(modes, sizes)
  if (!doc.sample) tools.append(gate)
  layout.append(article, rail)
  main.append(mast, tools, layout)
  function resize(delta) {
    size = Math.min(30, Math.max(16, size + delta))
    article.style.setProperty('--size', size + 'px')
    sizes.firstChild.disabled = size === 16
    sizes.lastChild.disabled = size === 30
  }

  function connect(next) {
    if (connected) {
      connected = false
      gate.textContent = '启用本机助手'
      changeMode('plain')
      serial++
      if (current) card(current)
      notice('本篇已停用助手。已发送的请求无法撤回。')
      return
    }
    const translateNow = typeof next === 'string'
    confirmAction(translateNow ? '启用助手并开始译读？' : '仅本篇启用助手', '需先安装本机助手。开启译读会随滚动发送可见原段。查词、追问会发送所在段落、选文和相关对话。助手可能转交给你配置的服务商。请勿用于敏感内容。', translateNow ? '同意并译读' : '同意并启用', async () => {
      try {
        const ok = await chrome.permissions.request({ permissions: ['nativeMessaging'] })
        if (signal.aborted) return
        if (!ok) throw Error()
        connected = true
        gate.textContent = '停用本机助手'
        if (current) card(current)
        if (typeof next === 'string') changeMode(next)
        else notice('本篇已启用。选择译读模式或查词后才会发送。')
      } catch { notice('未获得权限。可继续原文阅读，或重新启用助手。') }
    })
  }

  async function call(payload) {
    if (!connected || signal.aborted) throw Error('请先启用本机助手。')
    // The host's own timeout starts only after the OS has launched its process.
    let result, timer
    try {
      result = await Promise.race([
        chrome.runtime.sendNativeMessage('org.shudu.open', payload),
        new Promise(resolve => {
          timer = setTimeout(() => resolve({ ok: false, error: '助手长时间未响应。请检查安装和目录访问权限后重试。' }), 55000)
        })
      ])
    } catch { throw Error('无法连接助手。请检查安装目录和扩展 ID 后重试。') }
    finally { clearTimeout(timer) }
    if (!result?.ok) throw Error(result?.error || '助手未返回内容，请重试。')
    return result.data
  }

  function changeMode(next) {
    if (next !== 'plain' && !doc.sample && !connected) return connect(next)
    if (next === 'plain') generation++
    mode = next
    main.classList.toggle('parallel', next === 'parallel')
    main.classList.toggle('plain', next === 'plain')
    for (const b of modes.children) b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
    pump()
  }
  async function pump() {
    if (busy || mode === 'plain' || signal.aborted) return
    busy = true
    try {
      for (;;) {
        if (signal.aborted || mode === 'plain') break
        const i = [...visible].find(k => !panes[k].done)
        if (i === undefined) break
        const p = panes[i]
        const rect = p.unit.getBoundingClientRect()
        if (rect.bottom <= 0 || rect.top >= innerHeight) { visible.delete(i); continue }
        p.done = true
        const token = generation
        p.zh.textContent = '正在翻译…'
        try {
          const data = doc.sample ? blocks[i] : await call({ op: 'translate', text: blocks[i].text })
          if (token === generation) p.zh.textContent = data.translation
        } catch (err) {
          p.zh.replaceChildren(el('span', err.message), button('重试', () => { p.done = false; pump() }))
        }
        if (token !== generation) { p.done = false; p.zh.replaceChildren() }
      }
    } finally { busy = false }
  }
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      const i = Number(e.target.dataset.index)
      if (e.isIntersecting && e.intersectionRatio > 0) visible.add(i)
      else visible.delete(i)
    }
    pump()
  }, { threshold: 0.00001 })
  signal.addEventListener('abort', () => observer.disconnect())
  function progress() {
    const distance = document.documentElement.scrollHeight - innerHeight
    $('#progress').style.width = (distance > 0 ? Math.min(100, 100 * scrollY / distance) : 100) + '%'
  }
  addEventListener('scroll', progress, { signal, passive: true })
  addEventListener('resize', progress, { signal })
  function paint(i, saved = []) {
    const { text, term } = blocks[i]
    const source = panes[i].source
    const at = term ? text.indexOf(term) : -1
    const spans = saved.map(c => [c.offset, c.offset + c.quote.length])
    const cuts = new Set([0, text.length, ...spans.flat()])
    if (at >= 0) { cuts.add(at); cuts.add(at + term.length) }
    source.replaceChildren()
    let from = 0
    for (const to of [...cuts].sort((a, b) => a - b)) {
      if (to <= from) continue
      const piece = text.slice(from, to)
      const hot = at >= 0 && from >= at && to <= at + term.length
      const marked = spans.some(([a, b]) => from >= a && to <= b)
      const n = hot ? button(piece, () => pick(i, term, at), 'term') : el('span', piece)
      n.classList.toggle('marked', marked)
      source.append(n)
      from = to
    }
  }
  async function restore() {
    const saved = await getClips()
    if (signal.aborted) return
    const grouped = new Map()
    for (const c of saved) {
      if (c.url !== doc.url || c.title !== doc.title || c.sample !== !!doc.sample || blocks[c.index]?.text !== c.context) continue
      if (!grouped.has(c.index)) grouped.set(c.index, [])
      grouped.get(c.index).push(c)
    }
    panes.forEach((p, i) => {
      if (p.highlight || grouped.has(i)) paint(i, grouped.get(i))
      p.highlight = grouped.has(i)
    })
  }
  chrome.storage.onChanged.addListener(onChange)
  function onChange(changes, area) {
    if (area === 'local' && Object.keys(changes).some(k => k.startsWith('clip-'))) restore()
  }
  signal.addEventListener('abort', () => chrome.storage.onChanged.removeListener(onChange))
  blocks.forEach((b, i) => {
    const unit = el('section', null, 'unit')
    unit.dataset.index = i
    const num = button(String(i + 1).padStart(2, '0'), () => pick(i, b.text, 0), 'num')
    num.setAttribute('aria-label', '选取第 ' + (i + 1) + ' 段')
    const source = el(b.heading ? 'h2' : 'p', null, 'source')
    const zh = el('div', '', 'zh')
    panes.push({ unit, source, zh })
    paint(i)
    unit.append(num, source, zh)
    article.append(unit)
    observer.observe(unit)
    source.onclick = e => {
      if (e.target.closest('button') || !getSelection().isCollapsed) return
      const range = document.caretRangeFromPoint(e.clientX, e.clientY)
      if (!range || !source.contains(range.startContainer)) return
      const pos = offset(source, range.startContainer, range.startOffset)
      for (const m of b.text.matchAll(/[a-zA-Z]+(?:['’-][a-zA-Z]+)*/g)) {
        if (pos >= m.index && pos <= m.index + m[0].length) {
          pick(i, m[0], m.index)
          break
        }
      }
    }
  })
  function offset(source, node, start) {
    const r = document.createRange()
    r.selectNodeContents(source)
    r.setEnd(node, start)
    return r.toString().length
  }
  function selection() {
    const s = getSelection()
    if (!s.rangeCount || s.isCollapsed || !s.toString().trim()) return
    const r = s.getRangeAt(0)
    const i = panes.findIndex(p => p.source.contains(r.startContainer))
    if (i < 0) return
    const src = panes[i].source
    if (!src.contains(r.endContainer)) return notice('请在同一个原文段落内划选。')
    pick(i, s.toString().trim(), offset(src, r.startContainer, r.startOffset) + s.toString().search(/\S/))
  }
  article.addEventListener('pointerup', () => setTimeout(selection))
  article.addEventListener('keyup', selection)
  function pick(index, quote, offset) {
    if (signal.aborted) return
    const b = blocks[index]
    const clip = { title: doc.title, url: doc.url, sample: !!doc.sample, quote, offset, index,
      context: b.text, history: [], note: '' }
    if (doc.sample && quote === b.term) clip.word = b.word
    card(clip)
  }

  function resetRail() {
    current = null
    serial++
    rail.classList.remove('open')
    rail.replaceChildren(el('div', '摘录', 'eyebrow'), el('p', '点英文单词或划选原文，点段号可选整段。', 'muted'))
  }
  async function card(clip) {
    const request = ++serial
    current = clip
    const existing = (await getClips()).find(c => sameClip(c, clip))
    if (request !== serial || signal.aborted) return
    if (existing && !clip.id) Object.assign(clip, existing)
    const block = blocks[clip.index]
    const panel = el('div', null, 'card')
    const close = button('×', resetRail, 'close')
    close.setAttribute('aria-label', '收起摘录')
    panel.append(close, el('div', '第 ' + (clip.index + 1) + ' 段　/　' + (clip.sample ? '离线示例' : '摘录'), 'eyebrow'),
      el('h3', clip.quote))
    const content = el('div')
    const actions = row()
    const input = el('input')
    input.placeholder = '就这段文字追问…'
    input.setAttribute('aria-label', '追问内容')
    input.maxLength = 390
    const note = el('textarea')
    note.rows = 2
    note.placeholder = '写下想法…'
    note.setAttribute('aria-label', '我的笔记')
    note.value = clip.note
    note.maxLength = 3000
    note.oninput = () => { clip.note = note.value }
    const save = button(existing ? '更新收藏' : '划线收藏', async () => {
      save.disabled = true
      const old = (await getClips()).find(c => sameClip(c, clip))
      const record = old ? { ...clip, id: old.id, created: old.created, level: old.level, due: old.due }
        : schedule({ ...clip, id: 'clip-' + crypto.randomUUID(), created: Date.now() }, 'again')
      if (await putClip(record)) {
        Object.assign(clip, record)
        save.textContent = '更新收藏'
        notice('已存入阅读台')
      }
      save.disabled = false
    }, 'primary')
    const detail = el('details')
    detail.append(el('summary', '回看原段'), el('p', clip.context))
    if (doc.url) detail.append(link('打开原文 ↗', doc.url))
    const trail = el('div')
    function draw() {
      content.replaceChildren()
      fields(content, clip)
      actions.replaceChildren()
      trail.replaceChildren()
      if (doc.sample) {
        if (!clip.word) actions.append(button('学 ' + block.term, () => pick(clip.index, block.term, block.text.indexOf(block.term))))
        const n = clip.history.length
        if (n < 2) {
          const question = n ? '追问 · 再看一个细节' : '兔子洞 · 细读这段'
          actions.append(button(question, () => {
            clip.history.push({ question, answer: n ? block.next : block.first })
            draw()
          }))
        }
      } else if (connected) {
        if (!clip.word && clip.quote.length <= 120) actions.append(button('查用法', () => study('word')))
        actions.append(button('兔子洞 · 细读这段', () => study('ask', '这段话的关键在哪里？请结合选文解释。')))
        const ask = button('追问', () => {
          if (input.value.trim()) study('ask', input.value.trim())
          else { notice('先写下想问的问题。'); input.focus() }
        })
        input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) ask.click() }
        trail.append(input, ask)
      } else actions.append(button('启用助手查词与追问', connect))
    }
    async function study(op, question) {
      const payload = op === 'word' ? { op, text: clip.context, term: clip.quote } :
        { op, text: clip.context, question: ('选文「' + clip.quote.slice(0, 100) + '」 ' + question).slice(0, 500),
          history: clip.history.slice(-3) }
      actions.replaceChildren(el('span', '正在读取…'))
      trail.replaceChildren()
      save.disabled = true
      try {
        const data = await call(payload)
        if (request !== serial || signal.aborted) return
        if (op === 'word') clip.word = data
        else {
          clip.history.push({ question, answer: data.answer })
          input.value = ''
        }
      } catch (err) { if (request === serial) notice(err.message) }
      finally { save.disabled = false; draw() }
    }
    draw()
    panel.append(content, actions, trail, detail, note, row(save, link('阅读台 ↗', '#desk')))
    rail.replaceChildren(panel)
    rail.classList.add('open')
    rail.scrollTop = 0
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#dialog').open) resetRail()
  }, { signal })
  resetRail()
  changeMode(mode)
  restore()
  progress()
  if (doc.sample && matchMedia('(min-width: 1000px)').matches) pick(0, blocks[0].term, blocks[0].text.indexOf(blocks[0].term))
}
