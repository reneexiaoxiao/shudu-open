// Injected into the isolated world of the active tab. Keep this function self-contained.
export function capture() {
  const limit = 180000
  const skip = 'nav,aside,footer,form,button,dialog,[role="dialog"],[role="menu"],[role="navigation"],[aria-hidden="true"],[hidden],[contenteditable],input,textarea,select,script,style,noscript,video,audio,iframe,svg'
  const selectors = 'article,[itemprop="articleBody"],.entry-content,.post-content,main,[role="main"]'
  const visible = node => !node.closest(skip) && node.getClientRects().length &&
    node.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false
  const roots = [...document.querySelectorAll(selectors)].filter(visible)
  const root = roots.map(node => [node, node.innerText.length])
    .sort((a, b) => b[1] - a[1])[0]?.[0] || document.body
  const h1 = [...root.querySelectorAll('h1')].find(visible)
  const title = (h1?.innerText || document.title || '网页摘读').trim().slice(0, 240)
  const blocks = []
  let total = 0
  let truncated = false
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let owner, line = ''
  function flush() {
    const text = line.replace(/\s+/g, ' ').trim()
    line = ''
    if (!text || (owner === h1 && text === title)) return
    const size = Math.min(12000, limit - total)
    if (text.length > size) truncated = true
    if (size > 0) blocks.push({ text: text.slice(0, size), heading: /^H[1-6]$/.test(owner.tagName) })
    total += Math.min(text.length, size)
  }
  while (walker.nextNode()) {
    const node = walker.currentNode
    const el = node.parentElement
    if (!el || (!node.data.trim() && !line) || !visible(el)) continue
    const block = el.closest('p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,figcaption,td,th,section,div,article,main') || root
    if (block !== owner) {
      flush()
      if (blocks.length >= 1500 || total >= limit) { truncated = true; break }
      owner = block
    }
    line += node.data
  }
  flush()
  return { title, blocks, url: location.href, truncated }
}

export function cleanURL(raw) {
  try {
    const u = new URL(raw)
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.pathname.length > 1500) return ''
    return u.origin + u.pathname
  } catch { return '' }
}

export function manuscript(title, input) {
  const text = input.trim()
  if (!text || text.length > 180000 || text.includes('\0')) throw Error('请导入 1 至 18 万字的纯文本。')
  const blocks = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(s => ({
    text: s.replace(/^#{1,6}\s+(?=\S)/, ''), heading: /^#{1,6}\s+\S/.test(s)
  }))
  if (blocks.length > 1500 || blocks.some(b => b.text.length > 12000))
    throw Error('最多 1500 段，每段至多 12000 字。请分篇或换行后再试。')
  return { title: title.trim().slice(0, 240) || '未命名文稿', blocks, url: '' }
}

export function schedule(item, rating, now = Date.now()) {
  const level = rating === 'known' ? Math.min(item.level + 1, 4) : 0
  return { ...item, level, due: now + [1, 3, 7, 14, 30][level] * 86400000 }
}

export function dueItems(items, now = Date.now()) {
  return items.filter(item => item.due <= now).sort((a, b) => a.due - b.due).slice(0, 3)
}

export function sameClip(a, b) {
  return ['title', 'url', 'quote', 'context', 'index', 'offset', 'sample'].every(k => a[k] === b[k])
}

// Neutralize Markdown, raw HTML, wiki-links and spreadsheet formulas in interchange files.
const literal = s => String(s).replace(/[\r\n]+/g, ' ').replace(/[\\`*_{}[\]()<>#+.!|~=$^&:-]/g, '\\$&')
export function markdown(items) {
  return items.map(c => {
    const lines = ['## ' + literal(c.title), '> ' + literal(c.quote)]
    if (c.context !== c.quote) lines.push(literal(c.context))
    if (c.word) lines.push(...['meaning', 'usage', 'example', 'exampleZh'].map(k => literal(c.word[k])))
    for (const pair of c.history || []) lines.push('**' + literal(pair.question) + '**', literal(pair.answer))
    if (c.note) lines.push('笔记　' + literal(c.note))
    if (c.url) lines.push('[原文](<' + cleanURL(c.url).replaceAll('>', '%3E') + '>)')
    lines.push('第 ' + (c.index + 1) + ' 段 · ' + new Date(c.created).toISOString().slice(0, 10))
    return lines.join('\n\n')
  }).join('\n\n---\n\n')
}

export function csv(items) {
  const rows = [['摘录', '篇名', '出处', '原段', '释义', '用法', '例句', '例句译文', '笔记', '追问', '收藏日期']]
  for (const c of items) rows.push([c.quote, c.title, c.url, c.context, c.word?.meaning, c.word?.usage,
    c.word?.example, c.word?.exampleZh, c.note, c.history?.map(p => p.question + '\n' + p.answer).join('\n'),
    new Date(c.created).toISOString().slice(0, 10)])
  const cell = value => {
    let s = String(value ?? '').replaceAll('"', '""')
    if (/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]/u.test(s)) s = "'" + s
    return '"' + s + '"'
  }
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n')
}
