import { verifyPublicFormSession } from '../../../utils/public-form-session'

export default defineEventHandler(async event => {
  const headers = verifyPublicFormSession(event, 'comments')
  const raw = await readRawBody(event) || ''
  if (Buffer.byteLength(raw) > 24000) throw createError({ statusCode: 413, data: { error: 'متن درخواست بیش از حد طولانی است.' } })
  let body: Record<string, unknown>
  try { body = JSON.parse(raw); if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error() } catch {
    throw createError({ statusCode: 422, data: { error: 'اطلاعات فرم معتبر نیست.' } })
  }
  try {
    return await $fetch(`${useRuntimeConfig(event).cmsApiBase}/comments/${encodeURIComponent(getRouterParam(event, 'slug') || '')}`, {
      method: 'POST', body: { name: body.name, email: body.email, body: body.body, website: body.website },
      headers,
      timeout: 8000, retry: 0, redirect: 'error'
    })
  } catch (error: any) {
    const status = error?.response?.status
    const code = [403, 404, 413, 422, 429].includes(status) ? status : 503
    throw createError({ statusCode: code, data: code === 422 || code === 429 || code === 404 ? error.data : { error: 'ثبت دیدگاه انجام نشد؛ متن شما حفظ شده است. دوباره تلاش کنید.' } })
  }
})
