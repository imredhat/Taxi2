<template>
  <header ref="header" class="public-header" @keydown.esc.prevent.stop="closeOnEscape">
    <nav class="header-shell" :aria-label="cms.attrs['field-001']['aria-label']">
      <NuxtLink class="site-brand" :to="cms.attrs['field-002']['to']" :aria-label="cms.attrs['field-003']['aria-label']" @click="closeMenus"><span class="brand-icon" aria-hidden="true"><SiteLogo decorative /></span><span><strong>{{ cms.copy["strong-001"] }}</strong><small>{{ cms.copy["small-002"] }}</small></span></NuxtLink>
      <div id="public-navigation" class="primary-links" :class="{ open: menuOpen }" @wheel.stop>
        <NuxtLink v-for="item in cms.primary" :key="item.path" :to="item.path" @click="closeMenus">{{ item.title }}</NuxtLink>
        <div class="regulations-dropdown">
          <button id="regulations-button" ref="rulesButton" type="button" class="rules-toggle" :class="{ active: route.path.startsWith('/services/') }" :aria-expanded="rulesOpen" aria-controls="regulations-links" @click="rulesOpen = !rulesOpen">{{ cms.copy["button-006"] }}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5"/></svg></button>
          <div v-show="rulesOpen" id="regulations-links" class="rules-panel" aria-labelledby="regulations-button"><NuxtLink v-for="item in serviceLinks" :key="item.slug" :to="item.path" :aria-current="route.path === item.path ? 'page' : undefined" @click="closeMenus">{{ item.title }}<span aria-hidden="true">{{ cms.copy["span-007"] }}</span></NuxtLink></div>
        </div>
        <NuxtLink v-for="item in cms.secondary" :key="item.path" :to="item.path" @click="closeMenus">{{ item.title }}</NuxtLink>
      </div>
      <div class="header-actions"><a class="call-link" :href="cms.attrs['field-011']['href']">{{ cms.copy["a-013"] }}</a><button ref="menuButton" class="mobile-toggle" type="button" :aria-label="cms.attrs['field-012']['aria-label']" aria-controls="public-navigation" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div>
    </nav>
  </header>
</template>

<script setup>
const cms = await useCmsDocument('navigation')

const serviceLinks = cms.regulations
defineEmits(['login'])
const route = useRoute()
const header = ref(null)
const rulesButton = ref(null)
const menuButton = ref(null)
const menuOpen = ref(false)
const rulesOpen = ref(false)
function closeMenus() { menuOpen.value = false; rulesOpen.value = false }
function closeOnEscape() { const target = rulesOpen.value ? rulesButton.value : menuButton.value; closeMenus(); target?.focus() }
function closeOutside(event) { if (!header.value?.contains(event.target)) closeMenus() }
watch(() => route.fullPath, closeMenus)
onMounted(() => document.addEventListener('pointerdown', closeOutside))
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeOutside))
</script>

<style scoped>.brand-icon>img{display:block;width:100%;height:100%;object-fit:contain;padding:3px;border-radius:inherit}</style>

<style scoped>
.public-header{position:absolute;top:20px;right:5vw;left:5vw;z-index:40;font-family:Estedad,Tahoma,sans-serif;line-height:1.8}.public-header *{box-sizing:border-box}.header-shell{position:relative;max-width:1240px;min-height:72px;margin:auto;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:18px;border:1px solid #ffffffa6;border-radius:22px;background:#ffffffe8;backdrop-filter:blur(18px)}.site-brand{display:flex;align-items:center;gap:10px;color:#10231d;text-decoration:none;flex-shrink:0}.brand-icon{display:grid;place-items:center;width:46px;height:46px;background:#0b5d47;color:white;border-radius:15px}.brand-icon svg{width:31px;height:31px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.site-brand>span:last-child{display:flex;flex-direction:column}.site-brand strong{font-size:20px;line-height:1.2}.site-brand small{font-size:10px;color:#66766f;margin-top:4px}.primary-links{display:flex;align-items:center;gap:23px}.primary-links>a,.rules-toggle,.partner-login{font:600 12px Estedad,Tahoma,sans-serif;color:#3e5049;text-decoration:none}.primary-links>a{white-space:nowrap}.rules-toggle,.partner-login{border:0;background:none;padding:0;cursor:pointer}.rules-toggle{display:flex;align-items:center;gap:5px;white-space:nowrap}.rules-toggle svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.5}.rules-toggle.active,.primary-links>a:hover,.rules-panel>a[aria-current],.rules-panel>a:hover{color:#0b5d47}.regulations-dropdown{position:relative}.rules-panel{position:absolute;right:0;top:calc(100% + 22px);min-width:320px;padding:12px;background:white;border:1px solid #dce5df;border-radius:8px;box-shadow:0 18px 50px #10231d25}.rules-panel>a{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:11px 12px;color:#40554a;font-size:12px;text-decoration:none;border-radius:4px;line-height:1.9}.rules-panel>a:hover,.rules-panel>a[aria-current]{background:#edf4ef}.rules-panel>a>span{color:#99b2a4;font-size:15px}.header-actions{display:flex;align-items:center;gap:15px;flex-shrink:0}.call-link{padding:11px 18px;background:#0b5d47;color:#fff;min-height:46px;border-radius:12px;font-size:12px;font-weight:700;text-decoration:none}.mobile-toggle{display:none;width:44px;height:44px;align-items:center;justify-content:center;border:0;border-radius:8px;background:#edf4f0;cursor:pointer}.mobile-toggle svg{width:23px;height:23px;stroke:#10231d;stroke-width:2;fill:none}.public-header :focus-visible{outline:2px solid #168467;outline-offset:4px}@media(max-width:1180px){.primary-links{display:none;position:absolute;right:0;left:0;top:calc(100% + 10px);max-height:calc(100dvh - 125px);overflow-y:auto;overscroll-behavior:contain;flex-direction:column;align-items:stretch;gap:0;padding:14px;background:white;border:1px solid #dce5df;border-radius:12px;box-shadow:0 18px 45px #10231d20}.primary-links.open{display:flex}.primary-links>a,.rules-toggle{padding:12px;font-size:13px}.rules-toggle{width:100%;justify-content:space-between;text-align:right}.rules-panel{position:static;min-width:0;padding:3px 10px;margin:0 10px 8px;border:0;border-right:2px solid #dce5df;border-radius:0;box-shadow:none;background:#f6f9f6}.rules-panel>a{padding:10px;font-size:11px}.mobile-toggle{display:flex}.partner-login{display:none}}@media(max-width:640px){.public-header{top:12px;right:12px;left:12px}.header-shell{min-height:64px;padding:9px 12px}.brand-icon{width:40px;height:40px}.site-brand strong{font-size:17px}.call-link{display:none}.primary-links{max-height:calc(100dvh - 110px)}}
</style>
