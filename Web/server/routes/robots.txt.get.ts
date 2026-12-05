export default defineEventHandler(event => {
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  if (!seoIndexable(event)) return 'User-agent: *\nDisallow: /\n'
  return 'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /driver/\nDisallow: /passenger/\nDisallow: /support/\nDisallow: /api/\nDisallow: /cms-api/\nSitemap: ' + useRuntimeConfig(event).public.siteUrl.replace(/\/$/, '') + '/sitemap_index.xml\n'
})
