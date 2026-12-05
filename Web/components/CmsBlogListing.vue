<template>
  <main class="cms-page" dir="rtl">
    <SiteHeader @login="navigateTo('/?login=1')" />
    <section class="cms-heading"><div class="cms-shell"><span>{{ term ? (term.taxonomy === 'category' ? 'دسته‌بندی وبلاگ' : 'برچسب / هشتگ') : cms.copy['span-001'] }}</span><h1>{{ term ? term.name : cms.copy['h1-002'] }}</h1><p>{{ term ? term.description : cms.copy['p-003'] }}</p><NuxtLink v-if="term" to="/وبلاگ/">همه مطالب وبلاگ ←</NuxtLink></div></section>
    <section class="cms-shell blog-tools" aria-label="جست‌وجو و دسته‌بندی مطالب">
      <div class="blog-filter-row"><label>جست‌وجو در مطالب<input v-model.trim="query" type="search" placeholder="عنوان یا موضوع سفر…"></label><label>دسته‌بندی<select :value="term?.taxonomy === 'category' ? term.id : ''" @change="openCategory"><option value="">همه دسته‌بندی‌ها</option><option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }} ({{ category.count }})</option></select></label><p class="blog-result-count" role="status">{{ posts.length.toLocaleString('fa-IR') }} مطلب</p></div>
      <details class="blog-tag-directory"><summary>مرور برچسب‌ها و هشتگ‌ها <span>{{ tags.length.toLocaleString('fa-IR') }}</span></summary><label>جست‌وجوی برچسب<input v-model.trim="tagQuery" type="search" placeholder="نام هشتگ…"></label><nav class="taxonomy-links" aria-label="برچسب‌های وبلاگ"><NuxtLink v-for="tag in visibleTags" :key="tag.id" :to="tag.publicPath" :aria-current="term?.id === tag.id ? 'page' : undefined">#{{ tag.name.replace(/^#/, '') }}</NuxtLink></nav><button v-if="matchedTags.length > tagLimit" type="button" class="blog-more-tags" @click="tagLimit += 40">نمایش برچسب‌های بیشتر</button><p v-if="!matchedTags.length">برچسبی پیدا نشد.</p></details>
    </section>
    <section id="blog-posts" class="cms-shell cms-posts" aria-label="مطالب وبلاگ"><article v-for="post in visiblePosts" :key="post.slug"><NuxtLink class="post-main" :to="post.publicPath || '/blog/' + post.slug"><img :src="post.thumbnail || post.cover || '/images/pooyesh/hero-daylight.png'" :alt="post.title" width="600" height="320" loading="lazy"><div><time :datetime="post.publishedAt || post.date">{{ formatBlogDate(post.publishedLocal || post.date) }}</time><h2>{{ post.title }}</h2><p>{{ post.excerpt }}</p><span>{{ cms.copy['span-004'] }}</span></div></NuxtLink><nav v-if="post.categories?.length" class="post-category-links" :aria-label="'دسته‌بندی ' + post.title"><NuxtLink v-for="category in post.categories.slice(0, 2)" :key="category.id" :to="category.publicPath">{{ category.name }}</NuxtLink></nav></article><p v-if="!posts.length" class="blog-empty">مطلبی با این مشخصات پیدا نشد. <NuxtLink to="/وبلاگ/">مشاهده همه مطالب</NuxtLink></p></section>
    <nav v-if="totalPages > 1" class="cms-shell blog-pagination" aria-label="صفحه‌بندی مطالب وبلاگ">
      <p>صفحه {{ currentPage.toLocaleString('fa-IR') }} از {{ totalPages.toLocaleString('fa-IR') }} <span>— {{ posts.length.toLocaleString('fa-IR') }} مطلب</span></p>
      <div class="pagination-controls"><NuxtLink v-if="currentPage > 1" :to="pageLink(currentPage - 1)" rel="prev" class="pagination-step">قبلی</NuxtLink><span v-else class="pagination-step is-disabled" aria-disabled="true">قبلی</span><div class="pagination-numbers"><template v-for="(number, index) in pageNumbers" :key="index"><span v-if="number === null" class="pagination-gap" aria-hidden="true">…</span><span v-else-if="number === currentPage" class="pagination-current" aria-current="page" :aria-label="'صفحه ' + number.toLocaleString('fa-IR')">{{ number.toLocaleString('fa-IR') }}</span><NuxtLink v-else :to="pageLink(number)" :aria-label="'صفحه ' + number.toLocaleString('fa-IR')">{{ number.toLocaleString('fa-IR') }}</NuxtLink></template></div><NuxtLink v-if="currentPage < totalPages" :to="pageLink(currentPage + 1)" rel="next" class="pagination-step">بعدی</NuxtLink><span v-else class="pagination-step is-disabled" aria-disabled="true">بعدی</span></div>
    </nav>
    <section class="cms-support"><NuxtLink :to="cms.attrs['field-001']['to']">{{ cms.copy['NuxtLink-006'] }}</NuxtLink></section><HomepageFooter @login="navigateTo('/?login=1')" />
  </main>
</template>
<script setup>
import { compareBlogPosts, formatBlogDate } from '~/utils/blog'
import SiteHeader from '~/components/SiteHeader.vue'
import HomepageFooter from '~/components/HomepageFooter.vue'
const props = defineProps({ documentKey: { type: String, default: 'blog-layout' }, term: { type: Object, default: null }, pagination: { type: Object, default: null } })
const cms = await useCmsDocument(props.documentKey)
const { data: manifest, error: routeError } = await useAsyncData('cms-public-routes', () => $fetch('/cms-api/routes'))
if (routeError.value || !manifest.value) throw createError({ statusCode: 503, statusMessage: 'Content routes unavailable' })
const pagination = props.pagination || manifest.value.routes.find(item => item.path === (props.term?.publicPath || cms.publicPath))?.pagination
if (!pagination) throw createError({ statusCode: 404, statusMessage: 'Archive not found' })
const site = useNuxtData('cms-site').data
const categories = computed(() => (site.value.terms || []).filter(term => term.taxonomy === 'category'))
const tags = computed(() => (site.value.terms || []).filter(term => term.taxonomy === 'tag'))
const route = useRoute()
const query = ref(typeof route.query.s === 'string' ? route.query.s : ''), tagQuery = ref(''), tagLimit = ref(40)
const currentPage = ref(pagination.page)
const matchedTags = computed(() => tags.value.filter(tag => tag.name.includes(tagQuery.value)))
const visibleTags = computed(() => matchedTags.value.slice(0, tagLimit.value))
const acceptedCategoryIds = computed(() => {
  if (props.term?.taxonomy !== 'category') return []
  const ids = new Set([props.term.id]);let changed = true
  while (changed) { changed = false;for (const category of categories.value) if (ids.has(category.parentId) && !ids.has(category.id)) { ids.add(category.id);changed = true } }
  return [...ids]
})
const posts = computed(() => Object.values(site.value.documents).filter(doc => doc.kind === 'post').map(doc => doc.content).filter(post => !props.term || (props.term.taxonomy === 'category' ? post.categories?.some(category => acceptedCategoryIds.value.includes(category.id)) : post.tags?.some(tag => tag.id === props.term.id))).filter(post => (post.title + ' ' + post.excerpt).includes(query.value)).sort(compareBlogPosts))
function openCategory(event) { const category = categories.value.find(item => item.id === Number(event.target.value));navigateTo(category?.publicPath || '/وبلاگ/') }
const totalPages = computed(() => Math.max(1, Math.ceil(posts.value.length / pagination.pageSize)))
const visiblePosts = computed(() => posts.value.slice((currentPage.value - 1) * pagination.pageSize, currentPage.value * pagination.pageSize))
if (currentPage.value > totalPages.value) throw createError({ statusCode: 404, statusMessage: 'Archive page not found' })
const pageNumbers = computed(() => {
  const numbers = [...new Set([1, currentPage.value - 1, currentPage.value, currentPage.value + 1, totalPages.value])].filter(number => number > 0 && number <= totalPages.value).sort((a, b) => a - b)
  return numbers.flatMap((number, index) => index && number - numbers[index - 1] > 1 ? [null, number] : [number])
})
function pageLink(number) { return { path: number === 1 ? pagination.basePath : pagination.prefix + number + '/', query: query.value ? { s: query.value } : {} } }
watch(query, () => { currentPage.value = 1 })
watch(tagQuery, () => { tagLimit.value = 40 })
if (!props.pagination) useCmsSeo({ ...cms, pagination }, props.documentKey)
</script>

