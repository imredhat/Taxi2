// Accessibility adapter shared by the installed calendar in Nuxt and the PHP admin.
export const persianDigits = value => String(value).replace(/\d/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)])
export const calendarDayAttributes = (value, date, kind) => kind === 'day'
  ? { 'data-iso-date': date.format('YYYY-MM-DD'), 'aria-label': persianDigits(date.format('jD jMMMM jYYYY')) } : {}

export function enhancePersianCalendar(picker, trigger) {
  const root = picker.$refs.picker
  if (!root || !trigger) return () => {}
  root.classList.add('pooyesh-calendar'); root.id = trigger.id + '-calendar'
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'انتخاب تاریخ شمسی')
  trigger.setAttribute('aria-controls', root.id); trigger.setAttribute('aria-expanded', 'true')
  const close = document.createElement('button')
  close.type = 'button'; close.className = 'pooyesh-calendar-close'; close.textContent = '×'; close.setAttribute('aria-label', 'بستن تقویم')
  close.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); picker.visible = false })
  root.querySelector('.vpd-content').prepend(close)
  function decorate() {
    root.querySelectorAll('.vpd-day:not(.vpd-empty),.vpd-year-label,.vpd-month-label,.vpd-addon-list-item').forEach(node => {
      const disabled = node.getAttribute('disabled') === 'true'
      node.setAttribute('role', 'button'); node.tabIndex = disabled ? -1 : 0; node.setAttribute('aria-disabled', String(disabled))
      if (node.classList.contains('vpd-day')) node.setAttribute('aria-pressed', String(node.classList.contains('vpd-selected')))
    })
  }
  decorate()
  const observer = new MutationObserver(decorate); observer.observe(root, { childList: true, subtree: true })
  const visible = node => node.getClientRects().length && node.getAttribute('aria-disabled') !== 'true'
  function keydown(event) {
    event.stopPropagation() // Keep an enclosing booking dialog open; override the library's Tab dismissal.
    if (event.key === 'Escape') { event.preventDefault(); picker.visible = false; return }
    if (event.key === 'Tab') {
      const nodes = [...root.querySelectorAll('button:not(:disabled),[tabindex="0"]')].filter(visible)
      const index = nodes.indexOf(document.activeElement)
      event.preventDefault(); nodes[(index + (event.shiftKey ? -1 : 1) + nodes.length) % nodes.length]?.focus(); return
    }
    const day = event.target.closest('.vpd-day')
    if (day && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      const days = [...root.querySelectorAll('.vpd-day[tabindex="0"]')].filter(visible)
      const step = { ArrowLeft: 1, ArrowRight: -1, ArrowUp: -7, ArrowDown: 7 }[event.key]
      event.preventDefault(); days[Math.max(0, Math.min(days.length - 1, days.indexOf(day) + step))]?.focus()
    } else if (['Enter', ' '].includes(event.key) && event.target.getAttribute('role') === 'button') { event.preventDefault(); event.target.click() }
  }
  root.addEventListener('keydown', keydown)
  ;(root.querySelector('.vpd-selected[tabindex="0"]') || root.querySelector('.vpd-day[tabindex="0"]') || close).focus()
  return () => { observer.disconnect(); root.removeEventListener('keydown', keydown); trigger.setAttribute('aria-expanded', 'false') }
}
