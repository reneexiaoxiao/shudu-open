import { capture, cleanURL } from './core.js'

const read = document.querySelector('#read')
const error = document.querySelector('#error')
read.onclick = async () => {
  read.disabled = true
  error.hidden = true
  let key
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!cleanURL(tab?.url)) throw Error()
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, func: capture
    })
    if (!result?.blocks.length) throw Error()
    key = 'page-' + crypto.randomUUID()
    await chrome.storage.session.set({ [key]: { ...result, url: cleanURL(result.url) } })
    await chrome.tabs.create({ url: chrome.runtime.getURL('reader.html#' + key) })
  } catch {
    if (key) await chrome.storage.session.remove(key)
    error.textContent = '这页没有可读取的正文，或浏览器限制了访问。可复制文字后导入文稿。'
    error.hidden = false
  } finally {
    read.disabled = false
  }
}
