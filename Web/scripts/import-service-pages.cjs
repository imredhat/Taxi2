const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE_PATH || path.join(process.env.TEMP, 'pooyesh-browser-check/node_modules/playwright-core'));
const root = path.resolve(__dirname, '..');
const pages = [
  ['reservation-guide', 'چگونگی رزرو سرویس', 'چگونگی-استعلام-و-مراحل-رزرو-سرویس'],
  ['booking-rules', 'قوانین و مقررات رزرو و کنسلی', 'قوانین-و-مقررات-رزرو-و-کنسلی-سرویس'],
  ['faq', 'سوالات متداول', 'سوالات-متداول'],
  ['fleet-and-fares', 'تنوع خودرو و نحوه محاسبه کرایه', 'تنوع-خودرو-و-نحوه-محاسبه-کرایه'],
  ['membership', 'کارت اشتراک و مزایای آن', 'کارت-اشتراک-مشتری-و-مزایای-آن'],
  ['customers', 'مشتریان پویش تاکسی', 'مشتریان-پویش-تاکسی'],
  ['payment', 'پرداخت کرایه', 'پرداخت-کرایه'],
  ['proforma', 'درخواست پیش‌فاکتور', 'درخواست-پیش-فاکتور-سرویس-دربستی'],
  ['passenger-rights', 'حقوق مسافر', 'قوانین-و-مقررات-رزرو-و-کنسلی-سرویس/حقوق-مسافر']
];

async function main() {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const results = [];
  try {
    for (const [slug, title, sourcePath] of pages) {
      const source = `https://pooyeshtak30.ir/${sourcePath}/`;
      const response = await fetch(source, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`${slug}: HTTP ${response.status}`);
      const raw = await response.text();
      const page = await browser.newPage({ javaScriptEnabled: false });
      await page.route('**/*', route => route.abort());
      await page.setContent(raw.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<link\b[^>]*>/gi, ''));
      const data = await page.evaluate(() => {
        const element = document.querySelector('#primary') || document.querySelector('[data-elementor-type="wp-page"]') || document.querySelector('.entry-content');
        if (!element) throw new Error('Source content not found');
        const text = element.innerText.trim();
        const forms = [...element.querySelectorAll('form')].map(form => ({
          fields: [...form.querySelectorAll('.wpforms-field')].filter(field => !field.matches('.wpforms-field-hp,.wpforms-field-hidden')).map(field => ({
            label: field.querySelector('.wpforms-field-label')?.textContent.trim() || '',
            type: [...field.classList].find(name => /^wpforms-field-(text|name|email|phone|textarea|select|radio|checkbox|number|date-time|file-upload|rating)$/.test(name))?.replace('wpforms-field-', '') || '',
            required: !!field.querySelector('[required],.wpforms-required-label'),
            options: [...field.querySelectorAll('option')].map(option => option.textContent.trim())
          })).filter(field => field.type)
        }));
        const allowed = new Set(['H1','H2','H3','H4','H5','H6','P','UL','OL','LI','A','TABLE','THEAD','TBODY','TR','TH','TD','BR','STRONG','B','EM','I','BLOCKQUOTE','HR','IMG']);
        const ignored = new Set(['FORM','SCRIPT','STYLE','IFRAME','SVG','BUTTON']);
        const holder = document.createElement('div');
        function append(node, parent) {
          if (node.nodeType === 3) { parent.appendChild(document.createTextNode(node.textContent)); return; }
          if (node.nodeType !== 1 || ignored.has(node.tagName)) return;
          let target = parent;
          if (allowed.has(node.tagName)) {
            target = document.createElement(node.tagName === 'H1' ? 'h2' : node.tagName.toLowerCase());
            if (node.tagName === 'A') {
              const href = node.getAttribute('href') || '';
              if (/^(https?:|mailto:|tel:|\/|#)/i.test(href)) target.setAttribute('href', href);
            }
            if (node.tagName === 'IMG') {
              const src = node.getAttribute('data-src') || node.getAttribute('src') || '';
              if (!/^https?:\/\//i.test(src)) return;
              target.setAttribute('src', src);
              target.setAttribute('alt', node.getAttribute('alt') || '');
              target.setAttribute('loading', 'lazy');
            }
            if (node.tagName === 'TD' || node.tagName === 'TH') for (const attr of ['colspan', 'rowspan']) if (/^\d+$/.test(node.getAttribute(attr) || '')) target.setAttribute(attr, node.getAttribute(attr));
            parent.appendChild(target);
          }
          for (const child of node.childNodes) append(child, target);
        }
        for (const child of element.childNodes) append(child, holder);
        return { text, html: holder.innerHTML, forms, images: [...holder.querySelectorAll('img')].map(img => img.src) };
      });
      if (!data.text) throw new Error(`${slug}: Empty source content`);
      results.push({ slug, title, source, sourcePath: `/${sourcePath}/`, path: `/services/${slug}`, ...data });
      console.log(`${slug}: ${data.text.length} characters, ${data.forms.length} forms, ${data.images.length} images`);
      await page.close();
    }
  } finally { await browser.close(); }
  await fs.mkdir(path.join(root, 'data'), { recursive: true });
  await fs.writeFile(path.join(root, 'data/service-pages.json'), JSON.stringify(results, null, 2) + '\n');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
