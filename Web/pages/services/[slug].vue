<template><CmsServicePage :document-key="'page-' + String($route.params.slug)" /></template>
<script setup>
definePageMeta({ key: route => route.path })
</script>
