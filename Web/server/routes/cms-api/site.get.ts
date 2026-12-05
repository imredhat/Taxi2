export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  try {
    const result = await $fetch(`${config.cmsApiBase}/api/v1/site`, { timeout: 8000 })
    setHeader(event, 'Cache-Control', 'no-store')
    return result
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Content service unavailable' })
  }
})
