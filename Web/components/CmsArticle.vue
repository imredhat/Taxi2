<template><main class="cms-page" dir="rtl"><SiteHeader @login="navigateTo('/?login=1')"/><section class="cms-heading"><div class="cms-shell"><NuxtLink :to="post ? '/وبلاگ/' : '/'">{{ post ? 'وبلاگ و پویشگرد' : 'پویش تاکسی' }}{{ cms.copy["NuxtLink-001"] }}</NuxtLink><h1>{{ article.title }}</h1><p v-if="article.excerpt">{{ article.excerpt }}</p><time v-if="post" :datetime="article.publishedAt || article.date">{{ formatBlogDate(article.publishedLocal || article.date) }}</time></div></section><article class="cms-shell cms-body"><img v-if="article.cover" class="article-cover" :src="article.cover" :alt="article.title" width="1200" height="600"><div ref="articleBody" class="ck-content" v-html="articleHtml"></div><section v-if="post && article.categories?.length" class="article-taxonomy"><h2>دسته‌بندی‌های این مطلب</h2><nav class="taxonomy-links" aria-label="دسته‌بندی‌های مطلب"><NuxtLink v-for="category in article.categories" :key="category.id" :to="category.publicPath">{{ category.name }}</NuxtLink></nav></section><section v-if="post && article.tags?.length" class="article-taxonomy"><h2>برچسب‌ها و هشتگ‌ها</h2><nav class="taxonomy-links" aria-label="هشتگ‌های مطلب"><NuxtLink v-for="tag in article.tags" :key="tag.id" :to="tag.publicPath">#{{ tag.name.replace(/^#/, '') }}</NuxtLink></nav></section><BlogComments v-if="post && documentKey" :key="documentKey" :document-key="documentKey" /></article><section class="cms-support"><NuxtLink :to="cms.attrs['field-001']['to']">{{ cms.copy["NuxtLink-002"] }}</NuxtLink></section><HomepageFooter @login="navigateTo('/?login=1')"/></main></template>
<script setup>
useHead({ link: [{ rel: 'stylesheet', href: '/assets/vendor/ckeditor5/ckeditor5-content.css' }] })
const cms = await useCmsDocument('article-layout')

import { formatBlogDate } from '~/utils/blog'
import { createArticleToc } from '~/utils/article-toc'
import SiteHeader from '~/components/SiteHeader.vue'
import HomepageFooter from '~/components/HomepageFooter.vue'
import { localizeServiceHref } from '~/data/service-navigation'
const props = defineProps({article:{type:Object,required:true},post:{type:Boolean,default:false},documentKey:{type:String,default:''}})
const articleHtml = computed(() => props.article.html.replace(/https?:\/\/(?:www\.)?pooyeshtak30\.ir\/wp-content\/uploads\//g, '/wp-content/uploads/').replace(/href="([^"]*)"/g, (_, href) => `href="${localizeServiceHref(href)}"`).replace(/<(\/?)(h1)(\s[^>]*|)>/gi, '<$1h2$3>'))
const articleBody = ref(null)
watch([articleHtml, () => props.post, articleBody], ([, post, root], _, onCleanup) => {
  if (post && root) onCleanup(createArticleToc(root))
}, { flush: 'post' })
</script>
