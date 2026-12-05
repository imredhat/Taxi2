const uuid = () => crypto.randomUUID()

export default defineNuxtPlugin(nuxtApp => {
  let visitorId = localStorage.getItem('pooyesh_visitor_id')
  if (!visitorId) { visitorId = uuid(); localStorage.setItem('pooyesh_visitor_id', visitorId) }
  let sessionId = sessionStorage.getItem('pooyesh_session_id')
  if (!sessionId) { sessionId = uuid(); sessionStorage.setItem('pooyesh_session_id', sessionId) }
  let lastPath = ''
  const track = () => {
    const path = location.pathname
    if (path === lastPath || path.startsWith('/admin')) return
    lastPath = path
    fetch('/cms-api/analytics/visit', {
      method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ visitorId, sessionId, path, title: document.title, referrer: document.referrer })
    }).catch(() => {})
  }
  nuxtApp.hook('page:finish', track)
})
