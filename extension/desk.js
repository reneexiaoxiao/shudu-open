import { el, link, row, button, download, confirmAction, getClips, putClip, fields, notice } from './ui.js'
import { csv, markdown, schedule, dueItems } from './core.js'

export async function desk(main, signal) {
  main.className = 'solo desk'
  const heading = el('div', null, 'title')
  const review = el('section', null, 'review')
  const list = el('section')
  const search = el('input')
  search.type = 'search'
  search.placeholder = '搜索摘录、书名、笔记或释义'
  search.setAttribute('aria-label', '搜索收藏')
  const total = el('div', '', 'eyebrow')
  const scope = el('div', '', 'muted')
  const md = button('导出 Markdown', () => download('shudu.md', markdown(filtered()), 'text/markdown;charset=utf-8'))
  const table = button('导出 CSV', () => download('shudu.csv', csv(filtered()), 'text/csv;charset=utf-8'))
  const exports = row(md, table, scope)
  heading.append(total, el('h1', '阅读台'))
  if (sessionStorage.getItem('document')) heading.append(link('继续阅读上一份文稿 →', '#book'))
  let items = [], queue = [], version = 0
  main.append(heading, review, search, exports, list)

  function filtered() {
    const q = search.value.trim().toLowerCase()
    return q ? items.filter(c => [c.title, c.quote, c.context, c.note, ...Object.values(c.word || {}),
      ...c.history.flatMap(turn => [turn.question, turn.answer])].join(' ').toLowerCase().includes(q)) : items
  }
  function entry(c, practice) {
    const item = el('section', null, 'entry')
    const source = el('div', null, 'meta')
    const date = new Date(c.created).toLocaleDateString('zh-CN')
    const origin = c.sample ? link(c.title, '#sample') : c.url ? link(c.title + ' ↗', c.url) : el('span', c.title)
    source.append(origin, el('span', '第 ' + (c.index + 1) + ' 段 · ' + date))
    const reveal = el('div', null, 'answer')
    reveal.hidden = true
    if (c.context !== c.quote || (practice && !c.note && !c.word && !c.history.length)) reveal.append(el('p', c.context, 'context'))
    fields(reveal, c)
    if (c.note) reveal.append(el('p', c.note, 'note'))
    const show = button(practice ? '揭晓原段与笔记' : '展开回看', () => {
      reveal.hidden = !reveal.hidden
      show.textContent = reveal.hidden ? '展开回看' : '收起'
      show.setAttribute('aria-expanded', String(!reveal.hidden))
    })
    show.setAttribute('aria-expanded', 'false')
    item.append(source, el('h3', c.quote), show, reveal)
    if (practice) {
      const rate = async rating => {
        if (await putClip(schedule(c, rating))) notice(rating === 'known' ? '已延长复习间隔' : '明天再读')
      }
      reveal.append(row(button('明天再读', () => rate('again')), button('记住了', () => rate('known'), 'primary')))
    } else {
      const print = button('打印摘录', () => {
        item.classList.add('printing')
        window.print()
        item.classList.remove('printing')
      })
      const remove = button('删除收藏', () => confirmAction('删除这条收藏？',
        '原段、笔记及问答会一起从本机删除，无法恢复。', '删除', () => chrome.storage.local.remove(c.id)), 'danger')
      reveal.append(row(print, remove))
    }
    return item
  }
  function browse() {
    const result = filtered()
    list.replaceChildren()
    md.disabled = table.disabled = !result.length
    scope.textContent = result.length + ' 条'
    if (!result.length) {
      list.append(el('p', items.length ? '没有匹配的摘录。' : '还没有收藏。打开试读，点一个词或划选一句话。', 'muted'),
        items.length ? button('清除搜索', () => { search.value = ''; browse() }) : link('打开离线试读 →', '#sample'))
      return
    }
    let index = 0
    const more = button('再看 20 条', next)
    function next() {
      more.remove()
      for (const clip of result.slice(index, index + 20)) list.append(entry(clip, false))
      index += 20
      if (index < result.length) list.append(more)
    }
    next()
  }
  search.oninput = browse

  async function reload(first) {
    const token = ++version
    const all = await getClips()
    if (token !== version || signal.aborted) return
    items = all
    if (first) queue = dueItems(items).map(c => c.id)
    const due = queue.map(id => items.find(c => c.id === id && c.due <= Date.now())).filter(Boolean)
    total.textContent = '本机收藏　/　' + items.length + ' 条'
    search.hidden = exports.hidden = !items.length
    review.hidden = !due.length
    review.replaceChildren()
    if (due.length) review.append(el('div', '这次复习　·　还剩 ' + due.length + ' 条', 'eyebrow'), entry(due[0], true))
    browse()
  }
  function onChange(changes, area) {
    if (area === 'local' && Object.keys(changes).some(k => k.startsWith('clip-'))) reload(false)
  }
  chrome.storage.onChanged.addListener(onChange)
  signal.addEventListener('abort', () => chrome.storage.onChanged.removeListener(onChange))
  await reload(true)
}
