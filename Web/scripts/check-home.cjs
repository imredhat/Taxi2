const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, compileScript, compileTemplate } = require('@vue/compiler-sfc');
const root = path.resolve(__dirname, '..');

async function check() {
  for (const filename of ['pages/blog/index.vue','pages/blog/[slug].vue','pages/pages/[slug].vue','components/CmsArticle.vue','pages/services/[slug].vue', 'components/SiteHeader.vue', 'components/ServiceRequestForm.vue', 'pages/index.vue', 'pages/about.vue', 'pages/contact.vue', 'pages/book-a-ride.vue', 'components/BookingDialog.vue', 'components/HomepageContent.vue', 'components/HomepageFooter.vue']) {
    const { descriptor, errors } = parse(fs.readFileSync(path.join(root, filename), 'utf8'), { filename });
    assert.equal(errors.length, 0, `${filename}: parse errors`);
    const script = compileScript(descriptor, { id: filename });
    const template = compileTemplate({ source: descriptor.template.content, filename, id: filename, compilerOptions: { bindingMetadata: script.bindings } });
    assert.equal(template.errors.length, 0, `${filename}: template errors`);
  }
  const response = await fetch(process.env.HOME_CHECK_URL || 'http://localhost:3000/');
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.equal([...html.matchAll(/<footer\b/g)].length, 1, 'The homepage must have one footer');
  assert.ok(!/<nav[^>]+source-navigation/.test(html), 'Duplicate middle navigation');
  assert.ok(/<dialog[^>]+booking-dialog/.test(html), 'Missing booking dialog');
  for (const text of ['پکیج‌های پویش تاکسی', 'جدول نمونه محاسبه کرایه', 'نظرات سرویس‌گیرندگان', 'فرودگاه امام', 'حقوق مسافر', 'ورود همکاران']) {
    assert.ok(html.includes(text), `Missing rendered content: ${text}`);
  }
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'Duplicate element IDs');
  for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(anchor), `Missing anchor: ${anchor}`);
  for (const image of ['hero-daylight.png', 'hero-road.png', 'fleet-vip-daylight.png', 'luxury-drive.png']) assert.ok(fs.existsSync(path.join(root, 'public/images/pooyesh', image)), `Missing image: ${image}`);
  const aboutResponse = await fetch(new URL('/about', process.env.HOME_CHECK_URL || 'http://localhost:3000/'));
  assert.equal(aboutResponse.status, 200);
  const about = await aboutResponse.text();
  for (const text of ['فلسفه نام پویش تاکسی', 'تفسیر انتخاب شعار', 'نوآوری و همراهی با مشتری', 'رنگ سازمانی', 'گزارش پایان سفر و فاکتور پرداخت', 'داستان سیمرغ عطار']) assert.ok(about.includes(text), `Missing about content: ${text}`);
  assert.equal([...about.matchAll(/<footer\b/g)].length, 1, 'The about page must have one footer');
  const contactResponse = await fetch(new URL('/contact', process.env.HOME_CHECK_URL || 'http://localhost:3000/'));
  assert.equal(contactResponse.status, 200);
  const contact = await contactResponse.text();
  for (const text of ['تماس با پویش تاکسی', 'تلفکس', 'صاپست', 'تیم طراحی وب‌سایت', 'رانندگان و کیفیت سرویس‌دهی', 'PooyeshTak30@gmail.com']) assert.ok(contact.includes(text), `Missing contact content: ${text}`);
  assert.equal([...contact.matchAll(/<footer\b/g)].length, 1, 'The contact page must have one footer');
  const bookingResponse = await fetch(new URL('/book-a-ride', process.env.HOME_CHECK_URL || 'http://localhost:3000/'));
  assert.equal(bookingResponse.status, 200);
  const booking = await bookingResponse.text();
  for (const text of ['استعلام کرایه', 'مبدأ دقیق سفر', 'مقصد دقیق سفر', 'تکمیل اطلاعات سفر', 'بار همراه']) assert.ok(booking.includes(text), `Missing booking content: ${text}`);
  assert.equal([...booking.matchAll(/<footer\b/g)].length, 1, 'The booking page must have one footer');
  assert.match(booking, /<section[^>]+inline-booking/, 'The reservation form must render directly on the booking page');
  for (const field of ['name', 'phone', 'origin', 'destination', 'date', 'time', 'passengers', 'vehicle', 'luggage', 'notes']) assert.ok(booking.includes(`name="${field}"`), `Missing booking field: ${field}`);
  const services = JSON.parse(fs.readFileSync(path.join(root, 'data/service-pages.json'), 'utf8'));
  for (const page of services) {
    const res = await fetch(new URL(`/services/${page.slug}`, response.url));
    assert.equal(res.status, 200, page.slug);
    const rendered = await res.text();
    assert.ok(rendered.includes(page.title), `Missing title: ${page.slug}`);
    assert.ok(!/<script\b|\son\w+=/i.test(page.html), `Unsafe imported content: ${page.slug}`);
    const alias = await fetch(new URL(page.sourcePath, response.url), { redirect: 'manual' });
    assert.equal(alias.status, 301, `Missing original URL redirect: ${page.slug}`);
    assert.equal(alias.headers.get('location'), `/services/${page.slug}`);
    assert.equal([...rendered.matchAll(/<footer\b/g)].length, 1, page.slug);
    for (const image of page.images) assert.ok(fs.existsSync(path.join(root, 'public', image.src || image)), `Missing service image: ${JSON.stringify(image)}`);
  }
  console.log('All 13 public page checks passed: Vue compilation, SSR content, anchors, local images.');
}
check().catch(error => { console.error(error); process.exitCode = 1; });
