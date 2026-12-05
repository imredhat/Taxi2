import { splitCookiesString, type H3Event } from 'h3'
import { createHash, timingSafeEqual } from 'node:crypto'

type Scope = 'comments' | 'requests'
const cookieName = (scope: Scope) => scope === 'comments' ? 'pooyesh_comment_form' : 'pooyesh_request_form'
// ponytail: single-process counters; use a shared atomic store and trusted proxy
// IP configuration before scaling to multiple workers/reverse proxies.
const attempts = new Map<string, { count: number, expires: number }>()

export async function issuePublicFormSession(event: H3Event, scope: Scope) {
  setHeader(event, 'Cache-Control', 'no-store')
  try {
    const response = await $fetch.raw<{ token: string, cookieName: string, headerName: string, protection: string }>(`${useRuntimeConfig(event).cmsApiBase}/${scope}/token`, { timeout: 8000 })
    const result = response._data!
    const cookie = result.protection === 'session'
      ? splitCookiesString(response.headers.get('set-cookie') || '').map(value => value.split(';')[0]).find(value => value.startsWith(result.cookieName + '='))
      : `${result.cookieName}=${result.token}`
    if (!cookie) throw new Error('Form session unavailable')
    setCookie(event, cookieName(scope), JSON.stringify({ token: result.token, headerName: result.headerName, cookie }), {
      httpOnly: true, sameSite: 'strict', secure: getRequestURL(event).protocol === 'https:', path: `/cms-api/${scope}`, maxAge: 7200
    })
    return { token: result.token }
  } catch { throw createError({ statusCode: 503, data: { error: 'فرم در دسترس نیست؛ دوباره تلاش کنید.' } }) }
}

export function verifyPublicFormSession(event: H3Event, scope: Scope) {
  setHeader(event, 'Cache-Control', 'no-store')
  if (getHeader(event, 'origin') !== getRequestURL(event).origin ||
      (getHeader(event, 'sec-fetch-site') && getHeader(event, 'sec-fetch-site') !== 'same-origin')) {
    throw createError({ statusCode: 403, data: { error: 'ارسال فقط از فرم همین سایت مجاز است.' } })
  }
  let form: { token: string, cookie: string, headerName: string }
  try {
    form = JSON.parse(getCookie(event, cookieName(scope)) || '')
    const token = getHeader(event, scope === 'comments' ? 'x-comment-token' : 'x-form-token') || ''
    if (!/^(?:[a-f0-9]{32}|[a-f0-9]{64})$/.test(form.token) || !/^[\w-]+=[\w%.~-]+$/.test(form.cookie) || !/^[\w-]+$/.test(form.headerName) ||
        token.length !== form.token.length || !timingSafeEqual(Buffer.from(token), Buffer.from(form.token))) throw new Error()
  } catch { throw createError({ statusCode: 403, data: { error: 'اعتبار فرم تمام شده است؛ دوباره ارسال کنید.' } }) }
  const key = scope + ':' + createHash('sha256').update(getRequestIP(event) || 'unknown').digest('hex'), now = Date.now()
  for (const [ip, entry] of attempts) if (entry.expires <= now) attempts.delete(ip)
  const entry = attempts.get(key) || { count: 0, expires: now + 600000 }
  if (entry.count >= (scope === 'comments' ? 5 : 10) || (!attempts.has(key) && attempts.size >= 10000)) {
    setHeader(event, 'Retry-After', String(Math.max(1, Math.ceil((entry.expires - now) / 1000))))
    throw createError({ statusCode: 429, data: { error: 'تعداد ارسال‌ها زیاد است؛ چند دقیقهٔ دیگر تلاش کنید.' } })
  }
  entry.count++; attempts.set(key, entry)
  return { [form.headerName]: form.token, Cookie: form.cookie, 'X-Requested-With': 'XMLHttpRequest' }
}
