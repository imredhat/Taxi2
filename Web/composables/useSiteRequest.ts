export function useSiteRequest(type: 'booking' | 'proforma' | 'payment' | 'contact' | 'rating') {
  const sending = ref(false), error = ref(''), result = ref<{ reference: string, message: string } | null>(null), honeypot = ref('')
  const route = useRoute()
  let previousSignature = '', requestId = ''
  function clear() { error.value = ''; result.value = null }
  async function submit(data: Record<string, unknown>, receipt?: File | null) {
    if (sending.value) return
    clear(); sending.value = true
    try {
      const fileHash = receipt ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await receipt.arrayBuffer()))).map(v => v.toString(16).padStart(2, '0')).join('') : ''
      const signature = JSON.stringify({ data, fileHash, sourcePath: route.path })
      if (signature !== previousSignature) { requestId = crypto.randomUUID(); previousSignature = signature }
      const body = new FormData()
      body.append('payload', JSON.stringify({ type, requestId, sourcePath: route.path, honeypot: honeypot.value, data }))
      if (receipt) body.append('receipt', receipt)
      const { token } = await $fetch<{ token: string }>('/cms-api/requests/token')
      result.value = await $fetch('/cms-api/requests', { method: 'POST', headers: { 'X-Form-Token': token }, body, timeout: 25000, retry: 0 })
      return result.value
    } catch (failure: any) {
      const details = failure?.data?.data || failure?.data
      error.value = typeof details?.error === 'string' ? details.error : 'ثبت انجام نشد؛ اطلاعات شما حفظ شده است. دوباره تلاش کنید.'
      return null
    } finally { sending.value = false }
  }
  return { sending, error, result, honeypot, submit, clear }
}
