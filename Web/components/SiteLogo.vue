<template><img class="site-logo" :class="{ 'custom-logo': customLogo && !failed }" :src="failed ? DEFAULT_SITE_LOGO : logo" :alt="decorative ? '' : alt" width="48" height="48" decoding="async" @error="failed = true"></template>
<script setup>
import { DEFAULT_SITE_LOGO } from '~/composables/useSiteBrand'
defineProps({ decorative: { type: Boolean, default: false }, alt: { type: String, default: 'لوگوی پویش تاکسی' } })
const { logo, customLogo } = useSiteBrand()
const failed = ref(false)
watch(logo, () => { failed.value = false })
</script>
<style scoped>.site-logo{display:block;width:100%;height:100%;max-width:100%;object-fit:contain;object-position:center;border-radius:inherit}.site-logo.custom-logo{background:#fff;padding:3px}</style>
