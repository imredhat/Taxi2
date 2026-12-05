export async function cmsRoutes(event: any) {
  const config = useRuntimeConfig(event)
  try {
    return await $fetch<{ routes: { key: string; path: string; aliases: string[]; wordpressId?: number; modified: string; kind: string; noindex: boolean; pagination?: { basePath: string; page: number } }[] }>(`${config.cmsApiBase}/api/v1/routes`, { timeout: 8000 })
  } catch { throw createError({ statusCode: 503, statusMessage: 'Content routes unavailable' }) }
}
export function seoIndexable(event: any) {
  const config = useRuntimeConfig(event)
  return config.seoIndexable === true && getRequestHost(event, { xForwardedHost: true }).split(':')[0] === new URL(config.public.siteUrl).hostname
}
export function xml(value: string) { return value.replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]!)) }
