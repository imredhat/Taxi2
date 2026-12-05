const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
async function main() {
  const filename = path.join(root, 'data/service-pages.json');
  const pages = JSON.parse(await fs.readFile(filename, 'utf8'));
  const urls = [...new Set(pages.flatMap(page => page.images))];
  const assets = new Map();
  const failed = [];
  const directory = path.join(root, 'public/images/pooyesh/services');
  await fs.mkdir(directory, { recursive: true });
  for (let index = 0; index < urls.length; index += 6) {
    await Promise.all(urls.slice(index, index + 6).map(async url => {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
        const type = response.headers.get('content-type') || '';
        if (!response.ok || !type.startsWith('image/')) throw new Error(`HTTP ${response.status}`);
        const extension = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : type.includes('gif') ? 'gif' : 'jpg';
        const name = createHash('sha256').update(url).digest('hex').slice(0, 16) + '.' + extension;
        await fs.writeFile(path.join(directory, name), Buffer.from(await response.arrayBuffer()));
        assets.set(url, `/images/pooyesh/services/${name}`);
      } catch (error) { failed.push({ url, error: error.message }); }
    }));
  }
  for (const page of pages) {
    page.sourceImages = page.images;
    for (const [source, local] of assets) page.html = page.html.replaceAll(source, local);
    page.images = page.images.map(url => assets.get(url) || url);
    page.forms = page.forms.map(form => ({ ...form, fields: form.fields.filter(field => field.required || field.type === 'file-upload') }));
  }
  await fs.writeFile(filename, JSON.stringify(pages, null, 2) + '\n');
  console.log(JSON.stringify({ downloaded: assets.size, failed }, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
