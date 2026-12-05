export default defineEventHandler(async event => {
  event.context.cmsIndexable = seoIndexable(event)
  setHeader(event, 'X-Robots-Tag', seoIndexable(event) ? 'index, follow, max-image-preview:large' : 'noindex, nofollow, noarchive')
  const url = getRequestURL(event)
  const config = useRuntimeConfig(event), origin = config.public.siteUrl.replace(/\/$/, '')
  if (config.seoIndexable === true && getRequestHost(event, { xForwardedHost: true }).split(':')[0] === 'www.' + new URL(origin).hostname) return sendRedirect(event, origin + url.pathname + url.search, 301)
  if (url.pathname === '/' && url.searchParams.has('sitemap.xml')) return sendRedirect(event, '/sitemap_index.xml', 301)
  if (!['GET', 'HEAD'].includes(event.method) || /^\/(?:_nuxt|__nuxt|__vite|@|api|cms-api|assets|images|media|wp-content|admin|driver|passenger|support)(?:\/|$)/.test(url.pathname) || /\.[a-z0-9]+$/i.test(url.pathname)) {
    if (/^\/(?:admin|driver|passenger|support|api|cms-api)(?:\/|$)/.test(url.pathname)) setHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
    return
  }
  const { routes } = await cmsRoutes(event)
  let path: string
  try { path = decodeURIComponent(url.pathname) } catch { throw createError({ statusCode: 400, statusMessage: 'Malformed URL' }) }
  const wordpressId = url.searchParams.get('p') || url.searchParams.get('page_id')
  if (path === '/' && wordpressId && !routes.some(r => String(r.wordpressId) === wordpressId)) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
  let match = (path === '/' && wordpressId ? routes.find(r => String(r.wordpressId) === wordpressId) : null) || routes.find(r => r.path === path || r.path.replace(/\/$/, '') === path || r.aliases.some(a => a.replace(/\/$/, '') === path.replace(/\/$/, '')))
  const queryPage = match?.pagination ? url.searchParams.get('paged') ?? url.searchParams.get('page') : null
  if (queryPage !== null) {
    const page = /^[0-9]+$/.test(queryPage) ? Number(queryPage) : 0
    const basePath = match!.pagination!.basePath
    match = routes.find(item => item.pagination?.basePath === basePath && item.pagination.page === page)
    if (!match) { setHeader(event, 'X-Robots-Tag', 'noindex, nofollow'); throw createError({ statusCode: 404, statusMessage: 'Archive page not found' }) }
    url.searchParams.delete('paged'); url.searchParams.delete('page')
  }
  if (!match || match.noindex || (match.pagination && url.searchParams.has('s'))) setHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  if (match && (path !== match.path || wordpressId || queryPage !== null)) {
    if (wordpressId) { url.searchParams.delete('p'); url.searchParams.delete('page_id') }
    return sendRedirect(event, encodeURI(match.path) + url.search, 301)
  }
})
