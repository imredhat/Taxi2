import { createApp, h, ref, nextTick } from 'vue'
import DatePicker from 'vue3-persian-datetime-picker'
import { calendarDayAttributes, enhancePersianCalendar, persianDigits } from '../utils/persian-picker.js'
import '../assets/css/persian-picker.css'

document.querySelectorAll('input[data-jalali-picker]:not([readonly]):not([disabled])').forEach((input, index) => {
  input.id ||= 'admin-jalali-date-' + index
  const host = document.createElement('span'); input.after(host)
  const value = ref(input.value.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  let cleanup = () => {}
  createApp({ setup() {
    return () => h(DatePicker, {
      modelValue: value.value, 'onUpdate:modelValue': date => {
        value.value = date; input.value = persianDigits(date)
        input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }))
      }, format: 'jYYYY/jMM/jDD', displayFormat: 'jYYYY/jMM/jDD', locale: 'fa', color: '#0b5d47',
      customInput: '#' + input.id, appendTo: 'body', editable: false, autoSubmit: true, convertNumbers: true, highlight: calendarDayAttributes,
      onOpen: async picker => { await nextTick(); cleanup(); cleanup = enhancePersianCalendar(picker, input) },
      onClose: () => { cleanup(); input.focus({ preventScroll: true }) }
    })
  } }).mount(host)
  input.readOnly = true; input.setAttribute('aria-haspopup', 'dialog'); input.setAttribute('aria-expanded', 'false')
  input.style.cursor = 'pointer'; input.dataset.calendarReady = 'true'
  input.addEventListener('keydown', event => { if (['Enter', ' ', 'ArrowDown'].includes(event.key)) { event.preventDefault(); input.click() } })
})
