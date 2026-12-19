export const $ = selector => document.querySelector(selector)
export function el(tag, text, cls) {
  const n = document.createElement(tag)
  if (text != null) n.textContent = text
  if (cls) n.className = cls
  return n
}
export function button(text, action, cls) {
  const n = el('button', text, cls)
  n.onclick = action
  return n
}
export function link(text, href, cls) {
  const a = el('a', text, cls)
  a.href = href
  if (!href.startsWith('#')) {
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
  }
  return a
}
export function row(...nodes) {
  const r = el('div', null, 'actions')
  r.append(...nodes)
  return r
}
let hide
export function notice(text) {
  const n = $('#status')
  n.textContent = text
  clearTimeout(hide)
  hide = setTimeout(() => { n.textContent = '' }, 4200)
}
export function confirmAction(title, message, label, action) {
  const d = $('#dialog')
  $('#dialogTitle').textContent = title
  $('#dialogText').textContent = message
  $('#cancel').onclick = () => d.close()
  $('#accept').textContent = label
  $('#accept').onclick = () => { d.close(); action() }
  d.showModal()
}
export function download(filename, content, type) {
  const a = el('a')
  const url = URL.createObjectURL(new Blob([content], { type }))
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function fields(container, clip) {
  if (clip.word) {
    const { meaning, usage, example, exampleZh } = clip.word
    container.append(el('strong', meaning), el('p', usage), el('blockquote', example), el('p', exampleZh, 'muted'))
  }
  for (const turn of clip.history || []) container.append(el('h4', turn.question), el('p', turn.answer))
}
export async function getClips() {
  const all = await chrome.storage.local.get(null)
  return Object.entries(all).filter(([key]) => key.startsWith('clip-')).map(([, c]) => c)
    .sort((a, b) => b.created - a.created)
}
export async function putClip(clip) {
  try {
    await chrome.storage.local.set({ [clip.id]: clip })
    return true
  } catch {
    notice('收藏未保存。请先导出旧摘录，清理空间后重试。')
    return false
  }
}
