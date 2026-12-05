import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

function localPassengerMapKey() {
  if (process.env.NODE_ENV !== 'development') return ''
  try {
    return parseEnv(readFileSync(new URL('../AppUser/.env', import.meta.url), 'utf8')).EXPO_PUBLIC_NESHAN_MAP_KEY || ''
  } catch { return '' }
}

export default defineNuxtConfig({
  runtimeConfig: {
    paymentApiOrigin: 'http://127.0.0.1:3001',
    cmsApiBase: process.env.NUXT_CMS_API_BASE || 'http://localhost:8080',
    seoIndexable: process.env.NUXT_SEO_INDEXABLE === 'true',
    public: {
      neshanMapKey: process.env.NUXT_PUBLIC_NESHAN_MAP_KEY || localPassengerMapKey(),
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://pooyeshtak30.ir',
      weatherApiKey: process.env.NUXT_PUBLIC_WEATHER_API_KEY || ''
    }
  },
  modules: ['motion-v/nuxt'],
  css: ['~/assets/css/cms.css', '~/assets/css/persian-picker.css'],
  experimental: {
    appManifest: false
  },
  app: {
    head: {
      title: 'پویش تاکسی',
      htmlAttrs: { lang: 'fa', dir: 'rtl' },
      meta: [
        { name: 'description', content: 'پویش تاکسی | آژانس اینترنتی' },
        { name: 'keywords', content: 'پویش تاکسی, آژانس اینترنتی' }
      ],
      link: [
        { key: 'site-logo', rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon.png' }
      ]
    }
  },
  nitro: {
    compatibilityDate: '2026-09-19',
    devProxy: {
      '/api': {
        target: 'http://localhost:3001/api',
        changeOrigin: true
      }
    }
  },
  devServer: {
    port: 3003,
    host: 'localhost'
  }
})
