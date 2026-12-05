import { abortNavigation, createError, defineNuxtRouteMiddleware, navigateTo } from '#imports'

export default defineNuxtRouteMiddleware(async to => {
  if (import.meta.server || /^\/(?:login|panel|admin|driver|passenger|support)(?:\/|$)/.test(to.path)) return
  const { routes } = await $fetch<{ routes: { path: string; aliases: string[]; pagination?: { basePath: string; page: number } }[] }>('/cms-api/routes')
  let path: string
  try { path = decodeURIComponent(to.path) } catch { return abortNavigation() }
  let match = routes.find(r => r.path === path || r.path.replace(/\/$/, '') === path || r.aliases.some(a => a.replace(/\/$/, '') === path.replace(/\/$/, '')))
  const queryPage = match?.pagination ? to.query.paged ?? to.query.page : undefined
  const query = { ...to.query }
  if (queryPage !== undefined) {
    const page = typeof queryPage === 'string' && /^[0-9]+$/.test(queryPage) ? Number(queryPage) : 0
    const basePath = match!.pagination!.basePath
    match = routes.find(item => item.pagination?.basePath === basePath && item.pagination.page === page)
    if (!match) throw createError({ statusCode: 404, statusMessage: 'Archive page not found' })
    delete query.paged; delete query.page
  }
  if (match && (path !== match.path || queryPage !== undefined)) return navigateTo({ path: match.path, query, hash: to.hash }, { redirectCode: 301, replace: true })
})
