// Stable, crawlable URL; the CMS renders its current uploaded logo as a square PNG.
export default defineEventHandler(async event => {
  const config = useRuntimeConfig(event)
  try {
    const response = await $fetch.raw<ArrayBuffer>(`${String(config.cmsApiBase).replace(/\/$/, '')}/api/v1/brand-icon`, {
      responseType: 'arrayBuffer', timeout: 8000
    })
    if (!response.headers.get('content-type')?.startsWith('image/png')) throw new Error('Invalid icon response')
    setHeader(event, 'Content-Type', 'image/png')
    setHeader(event, 'Cache-Control', 'public, max-age=300')
    setHeader(event, 'X-Content-Type-Options', 'nosniff')
    return Buffer.from(response._data!)
  } catch {
    setHeader(event, 'Cache-Control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Site icon unavailable' })
  }
})
