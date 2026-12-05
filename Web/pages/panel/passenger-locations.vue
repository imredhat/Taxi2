<template>
  <div>
    <div class="row mb-3">
      <div class="col-12">
        <div class="d-flex justify-content-between align-items-center">
          <div>
            <h4 class="f-w-600 text-dark">موقعیت مسافران</h4>
            <p class="text-secondary mb-0">موقعیت‌های لحظه‌ای مسافران در سیستم</p>
          </div>
          <div>
            <span class="badge bg-primary f-s-14 ms-2">کل: {{ total }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="row mb-3">
      <div class="col-md-4">
        <input v-model="searchQuery" autocomplete="false" class="form-control" placeholder="جستجوی نام، تلفن..." type="search" @input="debounceSearch" />
      </div>
    </div>

    <div class="row">
      <div class="col-12">
        <div class="card">
          <div class="card-body">
            <div v-if="loading" class="text-center py-5"><div class="spinner-border text-primary"></div></div>
            <div v-else-if="items.length===0" class="text-center py-5"><p class="text-secondary">موقعیتی یافت نشد</p></div>
            <div v-else class="table-responsive">
              <table class="table align-middle">
                <thead>
                  <tr><th>#</th><th>نام</th><th>تلفن</th><th>موقعیت</th><th>آخرین آپدیت</th></tr>
                </thead>
                <tbody>
                  <tr v-for="(r,i) in items" :key="r.id">
                    <td>{{ (currentPage-1)*50+i+1 }}</td>
                    <td>
                      <div class="d-flex align-items-center">
                        <div class="h-35 w-35 d-flex-center b-r-50 bg-light-primary me-2"><i class="iconoir-user f-s-16"></i></div>
                        <span class="f-w-500">{{ r.first_name||'' }} {{ r.last_name||'' }}<span v-if="!r.first_name" class="text-secondary">بدون نام</span></span>
                      </div>
                    </td>
                    <td dir="ltr">{{ r.phone }}</td>
                    <td>
                      <span class="badge bg-info me-1" v-if="r.lat && r.lng">مختصات</span>
                      <small class="text-secondary d-block" v-if="r.lat && r.lng">
                        {{ r.lat }}, {{ r.lng }}
                        <a :href="'https://maps.google.com/?q='+r.lat+','+r.lng" target="_blank" class="ms-1 text-primary">
                          <i class="ti ti-map-pin f-s-12"></i> باز در نقشه
                        </a>
                      </small>
                      <span class="text-secondary" v-else>بدون مختصات</span>
                    </td>
                    <td class="f-s-13 text-secondary">{{ formatDate(r.updated_at) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-if="totalPages>1" class="d-flex justify-content-between align-items-center mt-3">
              <span class="text-secondary f-s-13">صفحه {{ currentPage }} از {{ totalPages }}</span>
              <ul class="pagination mb-0">
                <li class="page-item" :class="{disabled:currentPage===1}"><a class="page-link" href="#" @click.prevent="fetchData(currentPage-1)">قبلی</a></li>
                <li v-for="p in visiblePages" :key="p" class="page-item" :class="{active:p===currentPage}"><a class="page-link" href="#" @click.prevent="fetchData(p)">{{ p }}</a></li>
                <li class="page-item" :class="{disabled:currentPage===totalPages}"><a class="page-link" href="#" @click.prevent="fetchData(currentPage+1)">بعدی</a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'admin' })
useHead({ title: 'پویش تاکسی | موقعیت مسافران' })

const { apiFetch, errorMessage } = useApi()

const items = ref([])
const loading = ref(false)
const searchQuery = ref('')
const currentPage = ref(1)
const total = ref(0)
const totalPages = ref(0)
let searchTimeout = null

function formatDate(d) { return d ? new Date(d).toLocaleDateString('fa-IR', {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '—' }

const visiblePages = computed(() => {
  const pages = []
  const s = Math.max(1, currentPage.value-2)
  const e = Math.min(totalPages.value, s+4)
  for (let i=s;i<=e;i++) pages.push(i)
  return pages
})

function debounceSearch() {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(()=>fetchData(1),500)
}

async function fetchData(page=1) {
  if(page<1) return
  loading.value = true
  try {
    const p = new URLSearchParams({page, limit: 50})
    if(searchQuery.value) p.append('search', searchQuery.value)
    const res = await apiFetch(`/api/passenger-locations?${p}`)
    const data = await res.json()
    items.value = data.locations || []
    total.value = data.total || 0
    currentPage.value = data.page || 1
    totalPages.value = Math.ceil(data.total / 50)
  } catch(e) {
    console.error(e)
    alert(errorMessage(e))
  } finally {
    loading.value = false
  }
}

onMounted(()=>fetchData(1))
</script>