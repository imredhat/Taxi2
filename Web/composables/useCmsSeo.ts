export function useCmsSeo(content: any, key: string) {
  const config = useRuntimeConfig(), route = useRoute()
  const { logo } = useSiteBrand()
  const origin = String(config.public.siteUrl).replace(/\/$/, '')
  const indexable = useState('cms-indexable', () => import.meta.server ? useRequestEvent()?.context.cmsIndexable === true : false)
  useHead(() => {
    const c = toValue(content), seo = c.seo || {}
    const path = c.publicPath || route.path
    const canonical = origin + encodeURI(path)
    const pagination = c.pagination
    const pageLabel = pagination?.page > 1 ? ` | صفحه ${pagination.page.toLocaleString('fa-IR')}` : ''
    const title = (seo.title || c.title || 'پویش تاکسی') + pageLabel
    const description = (seo.meta?.find((m: any) => m.name === 'description')?.content || c.excerpt || c.title || '') + pageLabel
    const noindex = !indexable.value || (pagination && Object.hasOwn(route.query, 's')) || seo.meta?.some((m: any) => m.name === 'robots' && /noindex/.test(m.content))
    const isPost = key.startsWith('post-')
    const brandImage = new URL(logo.value, origin).href
    const image = c.cover ? new URL(c.cover, origin).href : brandImage
    const schema: any[] = [{ '@type': 'Organization', '@id': origin + '/#organization', name: 'پویش تاکسی', url: origin + '/', logo: { '@type': 'ImageObject', url: brandImage }, telephone: ['+982177901635', '+989229247081'] }, { '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/', name: 'پویش تاکسی', inLanguage: 'fa-IR', publisher: { '@id': origin + '/#organization' } }]
    if (path !== '/') schema.push({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'پویش تاکسی', item: origin + '/' }, { '@type': 'ListItem', position: 2, name: c.title || title, item: canonical }] })
    if (isPost) schema.push({ '@type': 'BlogPosting', '@id': canonical + '#article', headline: c.title, description, keywords: c.tags?.map((tag: any) => tag.name).join(', '), articleSection: c.categories?.map((category: any) => category.name), mainEntityOfPage: canonical, image: [image], datePublished: c.publishedAt || c.date, dateModified: c.modified || c.sourceModified || c.date, inLanguage: 'fa-IR', author: { '@type': 'Organization', name: 'پویش تاکسی', url: origin + '/' }, publisher: { '@id': origin + '/#organization' } })
    if (pagination || key.startsWith('term-')) schema.push({ '@type': 'CollectionPage', url: canonical, name: title, description, inLanguage: 'fa-IR', isPartOf: { '@id': origin + '/#website' } })
    const paginationLinks = []
    if (pagination?.page > 1) paginationLinks.push({ rel: 'prev', href: origin + encodeURI(pagination.page === 2 ? pagination.basePath : pagination.prefix + (pagination.page - 1) + '/') })
    if (pagination?.page < pagination?.totalPages) paginationLinks.push({ rel: 'next', href: origin + encodeURI(pagination.prefix + (pagination.page + 1) + '/') })
    return {
      ...seo, title, htmlAttrs: { lang: 'fa-IR', dir: 'rtl' },
      link: [...(seo.link || []).filter((l: any) => !['canonical', 'prev', 'next', 'icon', 'shortcut icon', 'apple-touch-icon', 'apple-touch-icon-precomposed'].includes(l.rel)), { key: 'canonical', rel: 'canonical', href: canonical }, { key: 'site-logo', rel: 'icon', type: 'image/png', sizes: '192x192', href: origin + '/favicon.png' }, ...paginationLinks],
      meta: [...(seo.meta || []).filter((m: any) => !['description', 'robots'].includes(m.name) && !m.property?.startsWith('og:') && !m.name?.startsWith('twitter:')), { name: 'description', content: description }, { name: 'robots', content: noindex ? 'noindex, nofollow, noarchive' : 'index, follow, max-image-preview:large' }, { property: 'og:locale', content: 'fa_IR' }, { property: 'og:site_name', content: 'پویش تاکسی' }, { property: 'og:type', content: isPost ? 'article' : 'website' }, { property: 'og:title', content: title }, { property: 'og:description', content: description }, { property: 'og:url', content: canonical }, { property: 'og:image', content: image }, { name: 'twitter:card', content: 'summary_large_image' }, { name: 'twitter:title', content: title }, { name: 'twitter:description', content: description }, { name: 'twitter:image', content: image }],
      script: [{ key: 'cms-schema', type: 'application/ld+json', innerHTML: JSON.stringify({ '@context': 'https://schema.org', '@graph': schema }).replace(/</g, '\\u003c') }]
    }
  })
}
