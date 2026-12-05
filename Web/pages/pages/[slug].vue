<template><CmsArticle :article="article" /></template>
<script setup>
definePageMeta({key:route=>route.fullPath})
const article = await useCmsDocument('custom-'+String(useRoute().params.slug))
useHead({title:article.title+' | پویش تاکسی',meta:[{name:'description',content:article.excerpt}],bodyAttrs:{class:'pooyesh-cms'}})
</script>
