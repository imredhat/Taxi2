<template><CmsArticle :article="article" :document-key="documentKey" post /></template>
<script setup>
definePageMeta({key:route=>route.fullPath})
const documentKey = 'post-'+String(useRoute().params.slug)
const article = await useCmsDocument(documentKey)
useHead({title:article.title+' | پویشگرد',meta:[{name:'description',content:article.excerpt}],bodyAttrs:{class:'pooyesh-cms'}})
</script>
