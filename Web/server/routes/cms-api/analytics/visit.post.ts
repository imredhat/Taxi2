export default defineEventHandler(async event => {
  const body = await readBody(event)
  if (!body || JSON.stringify(body).length > 4000) throw createError({ statusCode: 422 })
  try {
    await $fetch(`${useRuntimeConfig(event).cmsApiBase}/api/v1/analytics/visit`, {
      method: 'POST', body, timeout: 5000, retry: 0,
      headers: { 'user-agent': getHeader(event, 'user-agent') || '' }
    })
    setResponseStatus(event, 204)
    return null
  } catch {
    setResponseStatus(event, 204)
    return null
  }
})
