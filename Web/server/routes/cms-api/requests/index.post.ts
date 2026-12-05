import { verifyPublicFormSession } from '../../../utils/public-form-session'

export default defineEventHandler(async event => {
  const headers = verifyPublicFormSession(event, 'requests')
  const contentType = getHeader(event, 'content-type') || ''
  if (!contentType.startsWith('multipart/form-data;') || contentType.length > 200) throw createError({ statusCode: 415 })
  const limit = 6 * 1024 * 1024
  if (Number(getHeader(event, 'content-length')) > limit) throw createError({ statusCode: 413, data: { error: 'حجم درخواست بیش از حد مجاز است.' } })
  let body: Buffer | undefined
  if (getHeader(event, 'content-length')) body = await readRawBody(event, false)
  else {
    // Bound chunked uploads while reading, not after buffering an unlimited body.
    const chunks: Buffer[] = []; let size = 0
    for await (const chunk of event.node.req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > limit) throw createError({ statusCode: 413 })
      chunks.push(buffer)
    }
    body = Buffer.concat(chunks, size)
  }
  if (!body || body.length > limit) throw createError({ statusCode: 413, data: { error: 'حجم درخواست بیش از حد مجاز است.' } })
  try {
    return await $fetch(`${useRuntimeConfig(event).cmsApiBase}/requests`, {
      method: 'POST', headers: { ...headers, 'Content-Type': contentType }, body, timeout: 20000, retry: 0, redirect: 'error'
    })
  } catch (error: any) {
    const status = error?.response?.status
    const code = [403, 409, 413, 422, 429].includes(status) ? status : 503
    throw createError({ statusCode: code, data: [409, 413, 422, 429].includes(code) ? error.data : { error: 'ثبت انجام نشد؛ اطلاعات شما حفظ شده است. دوباره تلاش کنید.' } })
  }
})
