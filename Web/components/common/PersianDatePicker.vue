<template>
  <div class="jalali-datepicker-wrapper">
    <button :id="triggerId" type="button" class="persian-date-trigger" :disabled="disabled" aria-haspopup="dialog" aria-expanded="false" :aria-required="required || undefined">
      <span :class="{ 'date-placeholder': !modelValue }">{{ displayedDate || placeholder }}</span>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-11 4h.01M12 15h.01M16 15h.01"/></svg>
    </button>
    <input v-if="name" type="hidden" :name="name" :value="modelValue">
    <DatePicker ref="picker" v-model="dateValue" :type="type" :format="format" :display-format="displayFormat" :custom-input="'#' + triggerId" :min="min" :disabled="disabled" :editable="false" :auto-submit="true" :convert-numbers="true" color="#0b5d47" locale="fa" :highlight="calendarDayAttributes" @open="onOpen" @close="onClose" />
  </div>
</template>

<script setup>
import moment from 'moment-jalaali'
import { useId } from 'vue'
import { calendarDayAttributes, enhancePersianCalendar, persianDigits } from '~/utils/persian-picker'
const props = defineProps({
  modelValue: { type: String, default: '' }, placeholder: { type: String, default: 'انتخاب تاریخ…' },
  type: { type: String, default: 'date' }, format: { type: String, default: 'YYYY-MM-DD' },
  displayFormat: { type: String, default: 'jYYYY/jMM/jDD' }, name: { type: String, default: '' },
  inputId: { type: String, default: '' }, min: { type: String, default: '' },
  required: { type: Boolean, default: false }, disabled: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue'])
const generatedId = 'persian-date-' + useId().replace(/[^a-z0-9_-]/gi, '-')
const triggerId = computed(() => props.inputId || generatedId)
const picker = ref(null)
const dateValue = computed({ get: () => props.modelValue || '', set: value => emit('update:modelValue', value || '') })
const displayedDate = computed(() => props.modelValue ? persianDigits(moment(props.modelValue, props.format, true).format(props.displayFormat)) : '')
let cleanup = () => {}
async function onOpen(instance) { await nextTick(); cleanup(); cleanup = enhancePersianCalendar(instance, document.getElementById(triggerId.value)) }
function onClose() { cleanup(); document.getElementById(triggerId.value)?.focus({ preventScroll: true }) }
onBeforeUnmount(() => { cleanup(); if (picker.value) window.clearInterval(picker.value.updateNowInterval) })
defineExpose({ close: () => { if (picker.value?.visible) { picker.value.visible = false; return true } return false } })
</script>

<style scoped>
.jalali-datepicker-wrapper{display:block;min-width:0}.persian-date-trigger{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:48px;margin-top:8px;padding:12px;border:1px solid #cedbd3;border-radius:8px;background:#fff;color:#10231d;font:14px Estedad,Tahoma,sans-serif;text-align:right;cursor:pointer}.persian-date-trigger svg{flex-shrink:0;color:#0b5d47}.date-placeholder{color:#66766f}.persian-date-trigger:focus-visible{outline:2px solid #0b5d47;outline-offset:4px}.persian-date-trigger:disabled{opacity:.55;cursor:not-allowed}@media(max-width:600px){.persian-date-trigger{font-size:16px;min-height:52px}}
</style>
