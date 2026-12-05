export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'no-store')
  try {
    return await $fetch(`${useRuntimeConfig(event).cmsApiBase}/api/v1/price-list`, { timeout: 8000 })
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Price list unavailable', message: 'دریافت لیست قیمت ممکن نشد. لطفاً دوباره تلاش کنید.' })
  }
})
