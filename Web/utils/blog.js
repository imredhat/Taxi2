export const compareBlogPosts = (a, b) => String(b.publishedAt || b.publishedLocal || b.date).localeCompare(String(a.publishedAt || a.publishedLocal || a.date)) || Number(b.sourceId || 0) - Number(a.sourceId || 0)
export function formatBlogDate(value) {
  const date = String(value || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return ''
  return new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Tehran' }).format(new Date(date + 'T12:00:00Z'))
}
