// Safe on production: token GETs and an unauthenticated POST, never a real reservation.
const assert = require('node:assert/strict')
const base = (process.env.FORM_CHECK_URL || 'http://localhost:3000').replace(/\/$/, '')

async function main() {
  for (const scope of ['requests', 'comments']) {
    const response = await fetch(`${base}/cms-api/${scope}/token`, {
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000)
    })
    assert.equal(response.status, 200, `${scope}: token endpoint failed`)
    const body = await response.json()
    assert.match(body.token, /^(?:[a-f0-9]{32}|[a-f0-9]{64})$/)
    assert.match(response.headers.get('cache-control') || '', /no-store/)
    const cookie = response.headers.getSetCookie().find(value => value.startsWith(`pooyesh_${scope === 'comments' ? 'comment' : 'request'}_form=`))
    assert.ok(cookie, `${scope}: form session cookie missing`)
    assert.match(cookie, /;\s*HttpOnly/i)
    assert.match(cookie, /;\s*SameSite=Strict/i)
    assert.ok(cookie.includes(`Path=/cms-api/${scope}`))
    if (base.startsWith('https:')) assert.match(cookie, /;\s*Secure/i)
    const form = JSON.parse(decodeURIComponent(cookie.split(';')[0].slice(cookie.indexOf('=') + 1)))
    assert.equal(form.token, body.token)
    assert.match(form.headerName, /^[\w-]+$/)
    assert.match(form.cookie, /^[\w-]+=[\w%.~-]+$/)
    console.log(`${scope}: token and private session cookie passed`)
  }
  // No cookie/token: rejection happens before forwarding to the backend or writing data.
  const rejected = await fetch(`${base}/cms-api/requests`, {
    method: 'POST', headers: { Origin: new URL(base).origin, 'Sec-Fetch-Site': 'same-origin' },
    signal: AbortSignal.timeout(20000)
  })
  assert.equal(rejected.status, 403, 'Missing CSRF session must be rejected')
  console.log('CSRF rejection passed; no reservation submitted')
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
