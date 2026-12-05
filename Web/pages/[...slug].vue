<template>
  <CmsServicePage v-if="isService" :document-key="key" />
  <CmsBlogListing v-else-if="pagination" :document-key="pagination.documentKey" :term="term" :pagination="pagination" />
  <CmsArticle v-else :article="article" :post="isPost" :document-key="key" />
</template>
<script setup>
// Section anchors keep the same article mounted; pagination/search still get fresh pages.
definePageMeta({ key: route => route.fullPath.split('#')[0] })
await useCmsDocument('navigation')
const route = useRoute(), site = useNuxtData('cms-site').data
const path = decodeURIComponent(route.path)
const { data: manifest, error: routeError } = await useAsyncData('cms-public-routes', () => $fetch('/cms-api/routes'))
if (routeError.value || !manifest.value) throw createError({ statusCode: 503, statusMessage: 'Content routes unavailable' })
const pagination = manifest.value.routes.find(item => item.path === path)?.pagination
const entry = pagination ? [pagination.documentKey, site.value.documents[pagination.documentKey]] : Object.entries(site.value.documents).find(([, doc]) => doc.content.publicPath === path)
const term = pagination?.termId ? site.value.terms?.find(item => item.id === pagination.termId) : null
if (!entry && !term) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
const key = term ? 'term-' + term.id : entry[0], isPost = entry?.[1].kind === 'post'
const isService = key.startsWith('page-') || (entry?.[1].kind === 'page' && !!entry[1].content.serviceType)
const baseArticle = term ? { title: term.name, publicPath: term.publicPath, seo: { title: `${term.name} | پویش تاکسی`, meta: [{ name: 'description', content: term.description || `مطالب ${term.taxonomy === 'category' ? 'دسته‌بندی' : 'برچسب'} ${term.name} در وبلاگ پویش تاکسی` }, { name: 'robots', content: term.count ? 'index, follow, max-image-preview:large' : 'noindex, follow' }] } } : await useCmsDocument(key)
const article = pagination ? { ...baseArticle, publicPath: path, pagination } : baseArticle
useCmsSeo(article, key)
useHead({ bodyAttrs: { class: isService ? 'pooyesh-service' : 'pooyesh-cms' } })
</script>
