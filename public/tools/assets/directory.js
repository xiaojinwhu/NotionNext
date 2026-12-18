// The Next.js landing page and the standalone /tools/ directory share behavior.
export function mountDirectory(root) {
  const one = selector => root.querySelector(selector)
  const all = selector => Array.from(root.querySelectorAll(selector))
  const cards = all('.lf-tool')
  const search = one('#search')
  const filters = all('[data-filter]')
  const dialog = one('dialog')
  const clear = one('.lf-search button')
  const stored = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
  }
  let saved = new Set()
  let group = 'all'
  let savedOnly = location.hash === '#saved'
  let timer
  const controller = new AbortController()
  const listen = (el, name, fn) => el.addEventListener(name, fn, { signal: controller.signal })
  const announce = message => {
    const box = one('#toast')
    box.textContent = message
    box.hidden = false
    clearTimeout(timer)
    timer = setTimeout(() => { box.hidden = true }, 1900)
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true }
    catch { announce('Changes will only last in this tab.'); return false }
  }
  function sync() {
    const list = stored('lf-saved', [])
    saved = new Set(Array.isArray(list) ? list : [])
    root.classList.toggle('lf-dark', stored('lf-dark', 0) === 1)
    show()
  }
  function show() {
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
    let count = 0
    for (const card of cards) {
      const btn = card.querySelector('button')
      const active = saved.has(btn.dataset.save)
      btn.setAttribute('aria-pressed', active)
      const title = card.querySelector('h2').textContent
      btn.title = (active ? 'Unsave ' : 'Save ') + title
      btn.setAttribute('aria-label', btn.title)
      const keywords = [card.dataset.keys, title, card.querySelector('p').textContent,
        card.dataset.group].join(' ').toLowerCase()
      card.hidden = (savedOnly && !active) || (group !== 'all' && group !== card.dataset.group) ||
        !terms.every(term => keywords.includes(term))
      if (!card.hidden) count++
    }
    for (const btn of filters) btn.setAttribute('aria-pressed', btn.dataset.filter === group)
    one('#lf-results').textContent = count + (savedOnly ? ' saved' : '') + (count === 1 ? ' tool' : ' tools')
    one('.lf-none').hidden = count !== 0
    const empty = savedOnly && !cards.some(card => saved.has(card.querySelector('button').dataset.save))
    one('.lf-none h2').textContent = empty ? 'No saved tools yet' : 'No matching tools'
    one('.lf-none p').textContent = empty ? 'Use the bookmark on a tool to keep it here.' : 'Try a different search or clear your filters.'
    one('#savednav').classList.toggle('current', savedOnly)
    one('#allnav').classList.toggle('current', !savedOnly)
    clear.hidden = !search.value
    one('kbd').hidden = !clear.hidden
    const ad = one('#lf-ad')
    if (ad.children.length) ad.hidden = savedOnly || terms.length > 0 || group !== 'all'
  }
  function reset() {
    search.value = ''
    group = 'all'
    savedOnly = location.hash === '#saved'
    show()
  }
  listen(search, 'input', show)
  listen(one('form[role=search]'), 'submit', e => {
    e.preventDefault()
    const links = all('.lf-tool:not([hidden]) a')
    if (links.length === 1) links[0].click()
    else if (links.length) links[0].focus()
  })
  listen(clear, 'click', () => { search.value = ''; show(); search.focus() })
  for (const btn of filters) listen(btn, 'click', () => { group = btn.dataset.filter; show() })
  for (const btn of all('[data-save]')) listen(btn, 'click', () => {
    const id = btn.dataset.save
    const active = saved.has(id)
    if (active) saved.delete(id)
    else saved.add(id)
    if (write('lf-saved', [...saved])) announce(active ? 'Removed from saved tools' : 'Saved on this device')
    show()
  })
  listen(one('#privacy'), 'click', () => dialog.showModal())
  listen(one('#mode'), 'click', () => write('lf-dark', root.classList.toggle('lf-dark') ? 1 : 0))
  listen(one('.lf-none button'), 'click', () => {
    history.replaceState(null, '', location.pathname + location.search)
    reset()
    search.focus()
  })
  listen(window, 'hashchange', reset)
  listen(window, 'storage', sync)
  listen(window, 'pageshow', sync)
  listen(document, 'keydown', e => {
    if (dialog.open || e.ctrlKey || e.metaKey || e.altKey || e.target.isContentEditable) return
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
      e.preventDefault()
      search.focus()
    }
  })
  sync()
  return () => { clearTimeout(timer); controller.abort() }
}
