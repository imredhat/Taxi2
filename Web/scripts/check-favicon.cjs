// Read-only: safe for the deployed site. Does not request Google indexing.
const assert = require('node:assert/strict');
const origin = process.env.FAVICON_CHECK_URL || 'http://localhost:3000';
async function main() {
  for (const path of ['/', '/about/']) {
    const response = await fetch(new URL(path, origin));
    assert.equal(response.status, 200);
    const html = await response.text();
    const links = [...html.matchAll(/<link\b[^>]*>/gi)].map(match => match[0]);
    const icons = links.filter(link => /\brel="icon"/.test(link));
    assert.equal(icons.length, 1, 'Exactly one favicon is required');
    assert.match(icons[0], /type="image\/png"/);
    assert.match(icons[0], /sizes="192x192"/);
    assert.match(icons[0], /href="(?:https:\/\/pooyeshtak30\.ir)?\/favicon\.png"/);
  }
  for (const agent of ['Mozilla/5.0', 'Googlebot-Image/1.0']) {
    const response = await fetch(new URL('/favicon.png', origin), { headers: { 'User-Agent': agent } });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^image\/png/);
    assert.match(response.headers.get('cache-control'), /public/);
    if (origin.startsWith('https:')) assert.doesNotMatch(response.headers.get('x-robots-tag') || '', /noindex/i);
    const png = Buffer.from(await response.arrayBuffer());
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), 192);
    assert.equal(png.readUInt32BE(20), 192);
  }
  const legacy = await fetch(new URL('/favicon.ico', origin), { redirect: 'manual' });
  assert.equal(legacy.status, 301);
  assert.equal(legacy.headers.get('location'), '/favicon.png');
  const robots = await fetch(new URL('/robots.txt', origin)).then(response => response.text());
  if (origin.startsWith('https:')) {
    assert.doesNotMatch(robots, /^Disallow:\s*\/$/m);
    assert.doesNotMatch(robots, /^Disallow:\s*\/favicon/m);
  }
  console.log('Favicon passed: SSR links, PNG signature/192x192, public access, Googlebot-Image, cache, legacy redirect and robots.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
