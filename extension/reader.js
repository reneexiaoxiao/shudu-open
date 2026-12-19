import { manuscript } from './core.js'
import { sample } from './sample.js'
import { $, el, row, button, link, notice } from './ui.js'
import { openBook } from './book.js'
import { desk } from './desk.js'

const main = $('#main')
function theme(dark) {
  document.body.classList.toggle('dark', dark)
  $('#theme').setAttribute('aria-pressed', String(dark))
  $('#theme').textContent = dark ? '日读' : '夜读'
}
theme((await chrome.storage.local.get('dark')).dark ?? matchMedia('(prefers-color-scheme: dark)').matches)
$('#theme').onclick = () => {
  const dark = !document.body.classList.contains('dark')
  theme(dark)
  chrome.storage.local.set({ dark })
}

function compose() {
  const section = el('section', null, 'solo')
  const title = el('input')
  title.placeholder = '文稿标题'
  title.setAttribute('aria-label', '文稿标题')
  title.maxLength = 240
  const input = el('textarea')
  input.placeholder = '粘贴正文，每行一段。也可从 PDF 复制文字。'
  input.setAttribute('aria-label', '文稿正文')
  input.rows = 14
  const file = el('input')
  file.type = 'file'
  file.accept = '.txt,.md,.markdown'
  file.hidden = true
  const count = el('span', '', 'muted')
  input.oninput = () => { count.textContent = input.value.length.toLocaleString() + ' 字' }
  const load = button('打开 TXT / MD', () => file.click())
  file.onchange = async () => {
    const f = file.files[0]
    if (!f) return
    file.value = ''
    if (f.size > 750000 || !/\.(txt|md|markdown)$/i.test(f.name)) return notice('请选择 750 KB 以内的 TXT 或 Markdown 文件。')
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer())
      if (text.includes('\0')) throw Error()
      title.value = f.name.replace(/\.[^.]+$/, '').slice(0, 240)
      input.value = text
      input.oninput()
    } catch { notice('文件无法读取。请另存为 UTF-8 纯文本后重试。') }
  }
  const start = button('开始阅读 →', () => {
    try {
      const doc = manuscript(title.value, input.value)
      sessionStorage.setItem('document', JSON.stringify(doc))
      location.hash = 'book'
    } catch (e) { notice(e.message) }
  }, 'primary')
  section.append(el('div', 'LOCAL TEXT', 'eyebrow'), el('h1', '导入文稿'), title, input, file, row(load, start, count))
  main.append(section)
}

let stop, revision = 0
async function render() {
  stop?.()
  const rev = ++revision
  const signal = new AbortController()
  stop = () => signal.abort()
  const hash = location.hash.slice(1) || 'desk'
  $('#status').textContent = ''
  main.replaceChildren()
  document.title = '舒读 Open'
  main.className = ''
  $('#progress').style.width = '0'
  scrollTo(0, 0)
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#' + hash) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  if (hash === 'import') return compose()
  if (hash === 'desk') return desk(main, signal.signal)
  let doc
  if (hash === 'sample') doc = sample
  if (/^page-[a-f\d-]{36}$/.test(hash)) {
    const data = (await chrome.storage.session.get(hash))[hash]
    await chrome.storage.session.remove(hash)
    if (rev !== revision) return
    if (data) {
      sessionStorage.setItem('document', JSON.stringify(data))
      history.replaceState(null, '', '#book')
      doc = data
    }
  }
  if (hash === 'book') doc = JSON.parse(sessionStorage.getItem('document'))
  if (!doc) {
    main.append(el('h2', '阅读已结束，请从原网页重新打开。'), link('去阅读台', '#desk'))
    return
  }
  document.title = doc.title + ' · 舒读'
  openBook(main, doc, signal.signal)
}
addEventListener('hashchange', render)
render()
