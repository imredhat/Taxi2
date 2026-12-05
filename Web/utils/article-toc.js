const activeTocs = new WeakMap()

// Native DOM only: safe to import during SSR; initialize after the article is mounted.
export function createArticleToc(root) {
  if (!root) return () => {}
  activeTocs.get(root)?.()
  const document = root.ownerDocument, window = document.defaultView
  const headings = [...root.querySelectorAll('h2, h3, h4, h5, h6')].filter(heading => heading.textContent.trim() && !heading.closest('[hidden], [aria-hidden="true"]'))
  if (!headings.length) return () => {}

  const nav = document.createElement('nav')
  nav.className = 'article-toc'
  nav.dataset.articleToc = ''
  nav.setAttribute('aria-label', 'فهرست مطالب این مقاله')
  nav.dir = 'rtl'
  const details = document.createElement('details'), summary = document.createElement('summary'), count = document.createElement('span'), list = document.createElement('ol')
  details.open = true
  summary.append('فهرست مطالب')
  count.className = 'article-toc-count'
  count.textContent = headings.length.toLocaleString('fa-IR') + ' بخش'
  summary.append(count)
  details.append(summary, list)
  nav.append(details)

  const occupied = new Set([...document.querySelectorAll('[id]')].map(element => element.id)), claimed = new Set(), changed = [], parents = []
  for (const heading of headings) {
    const originalId = heading.getAttribute('id'), originalTabindex = heading.getAttribute('tabindex')
    const text = heading.textContent.replace(/\s+/g, ' ').trim(), level = Number(heading.tagName.slice(1))
    if (!heading.id || document.getElementById(heading.id) !== heading || claimed.has(heading.id)) {
      const base = 'toc-' + (text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section')
      let id = base, suffix = 2
      while (occupied.has(id)) id = base + '-' + suffix++
      heading.id = id
    }
    occupied.add(heading.id); claimed.add(heading.id)
    if (originalTabindex === null) heading.setAttribute('tabindex', '-1')
    changed.push({ heading, id: heading.id, originalId, originalTabindex })
    while (parents.length && parents.at(-1).level >= level) parents.pop()
    let parentList = list
    if (parents.length) {
      const parentItem = parents.at(-1).item
      parentList = parentItem.querySelector(':scope > ol') || parentItem.appendChild(document.createElement('ol'))
    }
    const item = document.createElement('li'), link = document.createElement('a')
    link.textContent = text
    link.setAttribute('href', '#' + encodeURIComponent(heading.id))
    item.append(link); parentList.append(item)
    parents.push({ level, item })
  }

  const introduction = [...root.querySelectorAll('p')].find(paragraph => paragraph.textContent.trim() && !paragraph.closest('blockquote, table, figure, nav, [hidden]'))
  if (introduction) introduction.after(nav)
  else root.prepend(nav)
  root.classList.add('has-article-toc')
  document.documentElement.classList.add('has-article-toc')

  // A copied section URL must also work when heading IDs are generated after hydration.
  const frame = window.requestAnimationFrame(() => {
    let hash
    try { hash = decodeURIComponent(window.location.hash.slice(1)) } catch { return }
    const target = headings.find(heading => heading.id === hash)
    if (target) target.scrollIntoView({ block: 'start' })
  })
  let active = true
  const cleanup = () => {
    if (!active) return
    active = false
    window.cancelAnimationFrame(frame)
    nav.remove(); root.classList.remove('has-article-toc')
    for (const { heading, id, originalId, originalTabindex } of changed) {
      if (heading.id === id) originalId === null ? heading.removeAttribute('id') : heading.setAttribute('id', originalId)
      if (originalTabindex === null && heading.getAttribute('tabindex') === '-1') heading.removeAttribute('tabindex')
    }
    if (!document.querySelector('[data-article-toc]')) document.documentElement.classList.remove('has-article-toc')
    activeTocs.delete(root)
  }
  activeTocs.set(root, cleanup)
  return cleanup
}
