const loadCmsSite = () => $fetch<{ documents: Record<string, { content: any; title: string; kind: string }> }>('/cms-api/site')
export async function useCmsDocument(key: string) {
  if (key.startsWith('post-') || key.startsWith('custom-')) {
    const { data, error } = await useAsyncData('cms-document-' + key, () => $fetch<{content:any}>(`/cms-api/content/${key}`))
    if (error.value || !data.value) throw createError({ statusCode: (error.value as any)?.statusCode === 404 ? 404 : 503, statusMessage: 'Content unavailable' })
    return data.value.content
  }
  const { data, error } = await useAsyncData('cms-site', loadCmsSite, { deep: true, getCachedData: (key, app) => app.payload.data[key] ?? app.static.data[key] })
  if (error.value || !data.value) throw createError({ statusCode: 503, statusMessage: 'Content service unavailable', message: 'سرویس محتوای سایت در دسترس نیست. لطفاً سرویس Backend را اجرا کنید.' })
  const document = data.value.documents[key]
  if (!document) throw createError({ statusCode: 404, statusMessage: 'Content not found' })
  return document.content
}
