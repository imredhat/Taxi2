export default defineEventHandler(async event => {
  const slug = getRouterParam(event, 'slug') || ''
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) throw createError({ statusCode: 404 })
  try {
    const data = await $fetch(`${useRuntimeConfig(event).cmsApiBase}/api/v1/content/${slug}`, { timeout: 8000 })
    setHeader(event, 'Cache-Control', 'no-store')
    return data
  } catch (error:any) {
    throw createError({ statusCode: error.statusCode === 404 ? 404 : 503, statusMessage: 'Content unavailable' })
  }
})
