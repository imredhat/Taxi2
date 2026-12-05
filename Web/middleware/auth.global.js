import { ADMIN_SESSION_COOKIE, adminTokenClaims, readAdminSession } from '~/utils/adminSession'
import { defineNuxtRouteMiddleware, navigateTo, useCookie, useRuntimeConfig } from '#imports'

export default defineNuxtRouteMiddleware(async (to) => {
  if (!/^\/panel(?:\/|$)/.test(to.path)) return

  const sessionCookie = useCookie(ADMIN_SESSION_COOKIE, { sameSite: 'lax', path: '/' })
  const payload = adminTokenClaims(sessionCookie.value || '')
  if (!payload) {
    sessionCookie.value = null
    return navigateTo('/login', { replace: true, redirectCode: 302 })
  }

  if (import.meta.server) {
    try {
      const config = useRuntimeConfig()
      const result = await $fetch(`${config.paymentApiOrigin}/api/auth/check-session`, {
        headers: { authorization: `Bearer ${sessionCookie.value}` }
      })
      if (!['admin', 'super_admin'].includes(result?.user?.role)) throw new Error('Forbidden')
    } catch {
      sessionCookie.value = null
      return navigateTo('/login', { replace: true, redirectCode: 302 })
    }
  }

  // On client navigations, require the matching local session as well. The server
  // check above prevents protected page HTML from being rendered before redirect.
  if (import.meta.client) {
    const session = readAdminSession()
    if (!session || session.token !== sessionCookie.value) {
      sessionCookie.value = null
      return navigateTo('/login', { replace: true })
    }
  }
  if (to.path.replace(/\/$/, '') === '/panel') return navigateTo('/panel/dashboard', { replace: true })
})
