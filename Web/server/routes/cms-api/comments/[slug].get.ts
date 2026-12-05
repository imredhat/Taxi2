export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'no-store')
  const slug = getRouterParam(event, 'slug') || ''
  const page = getQuery(event).page || '1'
  if (typeof page !== 'string' || !/^[1-9][0-9]{0,6}$/.test(page)) throw createError({ statusCode: 404 })
  try {
    return await $fetch(`${useRuntimeConfig(event).cmsApiBase}/api/v1/comments/${encodeURIComponent(slug)}`, { query: { page }, timeout: 8000 })
  } catch (error: any) {
    throw createError({ statusCode: error?.response?.status === 404 ? 404 : 503, statusMessage: 'Comments unavailable' })
  }
})
