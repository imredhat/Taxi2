export const serviceLinks = [
  {
    "slug": "driver-cooperation",
    "title": "همکاری رانندگان",
    "sourcePath": "/درخواست-همکاری-راننده-با-پویش-تاکسی/",
    "path": "/درخواست-همکاری-راننده-با-پویش-تاکسی/"
  },
  {
    "slug": "reservation-guide",
    "title": "چگونگی رزرو سرویس",
    "sourcePath": "/چگونگی-استعلام-و-مراحل-رزرو-سرویس/",
    "path": "/چگونگی-استعلام-و-مراحل-رزرو-سرویس/"
  },
  {
    "slug": "booking-rules",
    "title": "قوانین و مقررات رزرو و کنسلی",
    "sourcePath": "/قوانین-و-مقررات-رزرو-و-کنسلی-سرویس/",
    "path": "/قوانین-و-مقررات-رزرو-و-کنسلی-سرویس/"
  },
  {
    "slug": "faq",
    "title": "سوالات متداول",
    "sourcePath": "/سوالات-متداول/",
    "path": "/سوالات-متداول/"
  },
  {
    "slug": "fleet-and-fares",
    "title": "تنوع خودرو و نحوه محاسبه کرایه",
    "sourcePath": "/تنوع-خودرو-و-نحوه-محاسبه-کرایه/",
    "path": "/تنوع-خودرو-و-نحوه-محاسبه-کرایه/"
  },
  {
    "slug": "membership",
    "title": "کارت اشتراک و مزایای آن",
    "sourcePath": "/کارت-اشتراک-مشتری-و-مزایای-آن/",
    "path": "/کارت-اشتراک-مشتری-و-مزایای-آن/"
  },
  {
    "slug": "customers",
    "title": "مشتریان پویش تاکسی",
    "sourcePath": "/مشتریان-پویش-تاکسی/",
    "path": "/مشتریان-پویش-تاکسی/"
  },
  {
    "slug": "payment",
    "title": "پرداخت کرایه",
    "sourcePath": "/پرداخت-کرایه/",
    "path": "/پرداخت-کرایه/"
  },
  {
    "slug": "proforma",
    "title": "درخواست پیش‌فاکتور",
    "sourcePath": "/درخواست-پیش-فاکتور-سرویس-دربستی/",
    "path": "/درخواست-پیش-فاکتور-سرویس-دربستی/"
  },
  {
    "slug": "passenger-rights",
    "title": "حقوق مسافر",
    "sourcePath": "/قوانین-و-مقررات-رزرو-و-کنسلی-سرویس/حقوق-مسافر/",
    "path": "/قوانین-و-مقررات-رزرو-و-کنسلی-سرویس/حقوق-مسافر/"
  }
]

const normalize = value => value.replace(/[\u200c\s]+/g, ' ').trim()
export function serviceHref(label) {
  const aliases = { 'درخواست همکاری': '/درخواست-همکاری-راننده-با-پویش-تاکسی/', 'شماره حساب جهت واریز کرایه': '/پرداخت-کرایه/', 'پشتیبانی و نظرات مشتریان': '/contact/', 'مشتریان سازمانی': '/مشتریان-پویش-تاکسی/', 'اخبار و رویدادها': '/#blog' }
  if (aliases[label]) return aliases[label]
  return serviceLinks.find(item => normalize(item.title) === normalize(label))?.path || `https://pooyeshtak30.ir/?s=${encodeURIComponent(label)}`
}
export function localizeServiceHref(href) {
  try {
    const url = new URL(href, 'https://pooyeshtak30.ir')
    if (!['pooyeshtak30.ir', 'www.pooyeshtak30.ir'].includes(url.hostname)) return href
    const pathname = decodeURIComponent(url.pathname).replace(/\/$/, '')
    const match = serviceLinks.find(item => item.sourcePath.replace(/\/$/, '') === pathname)
    if (match) return match.path + url.hash
    if (['/about', '/contact', '/book-a-ride'].includes(pathname)) return pathname + '/' + url.search + url.hash
    if (!pathname) return '/' + url.search + url.hash
    return url.pathname + url.search + url.hash
  } catch { return href }
  return href
}

