export const DEFAULT_SITE_LOGO = '/images/pooyesh/site-logo.svg'

// Public templates share the existing CMS request and navigation.logo field.
export function useSiteBrand() {
  const { data } = useNuxtData<{ documents: Record<string, { content: any }> }>('cms-site')
  const customLogo = computed(() => {
    const value = String(data.value?.documents?.navigation?.content?.logo || '').trim()
    if (/^\/(?!\/)/.test(value) && !/\s/.test(value)) return value
    try {
      const url = new URL(value)
      if (!/^https?:$/.test(url.protocol) || !url.hostname) return ''
      // Existing CMS uploads were saved as HTTP; serve our own known hosts securely.
      if (['pooyeshtak30.ir', 'www.pooyeshtak30.ir', 'api.pooyeshtak30.ir'].includes(url.hostname)) url.protocol = 'https:'
      return url.href
    } catch { return '' }
  })
  return { customLogo, logo: computed(() => customLogo.value || DEFAULT_SITE_LOGO) }
}
