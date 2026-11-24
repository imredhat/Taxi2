<template>

            <div class="row mb-3"><div class="col-12"><div class="d-flex justify-content-between align-items-center">
              <div><h4 class="f-w-600 text-dark">رانندگان در سفر</h4><p class="text-secondary mb-0">راننده هایی که سفر فعال دارند</p></div>
              <div>
                <span class="badge bg-primary f-s-14 ms-2">کل: {{ total }}</span>
              </div>
            </div></div></div>

            <div class="row"><div class="col-12"><div class="card"><div class="card-body">
              <div v-if="loading" class="text-center py-5"><div class="spinner-border text-primary"></div></div>
              <div v-else-if="items.length===0" class="text-center py-5"><p class="text-secondary">راننده‌ای در سفر یافت نشد</p></div>
              <div v-else class="table-responsive">
                <table class="table align-middle">
                  <thead><tr><th>#</th><th>راننده</th><th>تلفن</th><th>پلاک</th><th>خودرو</th><th>کلاس</th><th>مبدأ</th><th>مقصد</th><th>مسافت</th><th>وضعیت سفر</th><th>نقشه</th></tr></thead>
                  <tbody><tr v-for="(r,i) in items" :key="r.id">
                    <td>{{ (currentPage-1)*20+i+1 }}</td>
                    <td class="f-w-500">{{ r.first_name||'' }} {{ r.last_name||'' }}</td>
                    <td dir="ltr">{{ r.phone }}</td>
                    <td dir="ltr">{{ r.license_plate || '—' }}</td>
                    <td>{{ r.brand_name || '' }} {{ r.model_name || '' }}</td>
                    <td><span class="badge bg-info">{{ r.car_class || '—' }}</span></td>
                    <td>{{ r.pickup_address || '—' }}</td>
                    <td>{{ r.dropoff_address || '—' }}</td>
                    <td dir="ltr">{{ r.distance_km ? r.distance_km + ' کیلومتر' : '—' }}</td>
                    <td><span :class="rideStatusClass(r.ride_status)" class="badge">{{ rideStatusLabel(r.ride_status) }}</span></td>
                    <td>
                      <button class="btn btn-sm btn-outline-primary" @click="openMapModal(r)">
                        <i class="ti ti-map-pin me-1"></i>نمایش نقشه
                      </button>
                    </td>
                  </tr></tbody>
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
            </div></div></div></div>

            <!-- Map Modal -->
            <div class="modal fade" id="mapModal" tabindex="-1" ref="mapModalRef" aria-hidden="true">
              <div class="modal-dialog modal-xl modal-dialog-centered">
                <div class="modal-content">
                  <div class="modal-header">
                    <h5 class="modal-title"><i class="ti ti-map-pin me-2 text-primary"></i>نقشه سفر - {{ mapDriverName }}</h5>
                    <button type="button" class="btn-close" @click="closeMapModal"></button>
                  </div>
                  <div class="modal-body p-0" style="height: 500px;">
                    <div v-if="mapLoading" class="d-flex align-items-center justify-content-center h-100">
                      <div class="spinner-border text-primary"></div>
                    </div>
                    <div v-else-if="mapError" class="alert alert-danger m-3">{{ mapError }}</div>
                    <div v-else class="position-relative h-100">
                      <div ref="mapRef" class="w-100 h-100"></div>
                      <div class="position-absolute m-3" style="z-index: 1000; bottom: 0; left: 0;">
                        <div class="btn-group" role="group">
                          <button class="btn btn-sm btn-outline-secondary" @click="fitBounds" title="نمایش همه">
                            <i class="ti ti-zoom"></i>
                          </button>
                          <button class="btn btn-sm btn-outline-secondary" @click="centerDriver" title="مکان راننده">
                            <i class="ti ti-navigation"></i>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div v-if="mapData.ride && mapData.ride.pickup_address" class="modal-footer small text-secondary">
                    <div class="d-flex gap-3 flex-wrap w-100">
                      <span v-if="mapData.driverLocation"><i class="ti ti-navigation text-primary"></i> آخرین موقعیت راننده: {{ new Date(mapData.driverLocation.updated_at).toLocaleString('fa-IR') }}</span>
                      <span v-else class="text-danger">هنوز موقعیت راننده دریافت نشده است</span>
                      <span><i class="ti ti-map-pin text-success"></i> مبدأ: {{ mapData.ride.pickup_address }}</span>
                      <span><i class="ti ti-flag text-danger"></i> مقصد: {{ mapData.ride.dropoff_address }}</span>
                      <span v-if="mapData.stops.length"><i class="ti ti-map-pin-2 text-info"></i> توقف‌ها: {{ mapData.stops.length }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

</template>

<script setup>
const { apiFetch } = useApi()
definePageMeta({ layout: 'admin' })
useHead({
  title: 'پویش تاکسی | رانندگان در سفر',
  meta: [{ name: 'description', content: 'رانندگان دارای سفر فعال' }]
})

const visiblePages = computed(() => {
  const pages = []; const s = Math.max(1, currentPage.value-2); const e = Math.min(totalPages.value, s+4)
  for (let i=s;i<=e;i++) pages.push(i); return pages
})

const items = ref([]); const loading = ref(false)
const currentPage = ref(1); const total = ref(0); const totalPages = ref(0)

// Map Modal
const showMapModal = ref(false)
const mapLoading = ref(false)
const mapError = ref('')
const mapData = ref({ ride: null, driverLocation: null, stops: [] })
const mapDriverName = ref('')
const mapRef = ref(null)
const mapModalRef = ref(null)
let neshanMap = null
let markers = []
let mapModal = null
let locationTimer
let mapSession = 0
let driverMarker = null

async function fetchData(page=1) {
  if(page<1) return; loading.value=true
  try {
    const res = await apiFetch(`/api/driver-active-rides?page=${page}&limit=20`); const data = await res.json()
    items.value=data.drivers||[]; total.value=data.total||0; currentPage.value=data.page||1; totalPages.value=Math.ceil(data.total/20)
  } catch(e){console.error(e)} finally{loading.value=false}
}

function rideStatusLabel(s) {
  const map = { accepted: 'پذیرفته شده', arriving: 'در حال رسیدن', arrived: 'رسیده', in_progress: 'در سفر' }
  return map[s] || s
}
function rideStatusClass(s) {
  const map = { accepted: 'bg-info', arriving: 'bg-warning text-dark', arrived: 'bg-primary', in_progress: 'bg-success' }
  return map[s] || 'bg-secondary'
}

async function openMapModal(driver) {
  const session = ++mapSession
  showMapModal.value = true
  mapDriverName.value = `${driver.first_name || ''} ${driver.last_name || ''}`
  mapLoading.value = true
  mapError.value = ''
  mapData.value = { ride: null, driverLocation: null, stops: [] }

  if (!mapModal) {
    mapModal = new bootstrap.Modal(mapModalRef.value)
    mapModalRef.value.addEventListener('hidden.bs.modal', cleanupMap)
  }

  // Wait for modal to be fully shown before fetching data and initializing map
  const modalShown = new Promise(resolve => {
    const handler = () => {
      mapModalRef.value.removeEventListener('shown.bs.modal', handler)
      resolve()
    }
    mapModalRef.value.addEventListener('shown.bs.modal', handler)
  })

  mapModal.show()
  await modalShown

  try {
    const res = await apiFetch(`/api/driver-active-rides/${driver.id}/map`)
    const data = await res.json()
    if (session !== mapSession) return
    if (data && data.ride) {
      mapData.value = data
      console.log('openMapModal: data loaded', data)
    } else {
      mapError.value = 'داده‌های نقشه نامعتبر است'
    }
  } catch (e) {
    console.error(e)
    mapError.value = 'خطا در دریافت اطلاعات نقشه'
  } finally {
    if (session !== mapSession) return
    mapLoading.value = false
    // Initialize map after data loaded
    nextTick(() => {
      if (session !== mapSession) return
      initMap()
      pollLocation(driver.id, session)
    })
  }
}


function cleanupMap() {
  mapSession++
  clearTimeout(locationTimer)
  showMapModal.value = false
  if (neshanMap) neshanMap.remove()
  neshanMap = null
  driverMarker = null
  markers = []
}

function closeMapModal() {
  mapModal?.hide()
  cleanupMap()
}

async function pollLocation(driverId, session) {
  try {
    const res = await apiFetch('/api/driver-active-rides/' + driverId + '/location')
    const data = await res.json()
    if (session !== mapSession) return
    mapData.value.driverLocation = data.driverLocation
    if (neshanMap && data.driverLocation) {
      const point = [data.driverLocation.lat, data.driverLocation.lng]
      if (driverMarker) driverMarker.setLatLng(point)
      else {
        driverMarker = L.circleMarker(point, {radius:10,color:'#fff',weight:3,fillColor:'#2563eb',fillOpacity:1}).addTo(neshanMap)
        driverMarker.bindTooltip('آخرین موقعیت راننده')
        markers.push(driverMarker)
      }
    }
  } catch {
    // Retry while the map is open.
  } finally {
    if (session === mapSession) locationTimer = setTimeout(()=>pollLocation(driverId,session),3000)
  }
}

function initMap() {
  if (!mapRef.value || neshanMap) return

  // Load Leaflet from CDN
  if (typeof L === 'undefined') {
    // Load CSS first
    if (!document.querySelector('link[href*="leaflet.css"]')) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      link.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='
      link.crossOrigin = ''
      document.head.appendChild(link)
    }
    // Load JS
    const script = document.createElement('script')
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
    script.crossOrigin = ''
    script.onload = () => {
      initNeshanMap()
    }
    document.head.appendChild(script)
  } else {
    initNeshanMap()
  }
}

function initNeshanMap() {
  if (!mapRef.value || neshanMap) return

  try {
    // Create map centered on driver or pickup
    let center
    if (mapData.value.driverLocation) {
      center = [mapData.value.driverLocation.lat, mapData.value.driverLocation.lng]
      console.log('initNeshanMap: centering on driver', center)
    } else if (mapData.value.ride?.pickup_lat && mapData.value.ride?.pickup_lng) {
      center = [mapData.value.ride.pickup_lat, mapData.value.ride.pickup_lng]
      console.log('initNeshanMap: centering on pickup', center)
    } else {
      center = [35.6892, 51.3890] // Tehran fallback
      console.log('initNeshanMap: using fallback center')
    }

    neshanMap = L.map(mapRef.value).setView(center, 13)

    // Add OpenStreetMap tile layer (free, no key needed)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors'
    }).addTo(neshanMap)

    // Wait for map to be ready
    neshanMap.whenReady(() => {
      console.log('Map ready, adding markers')
      addMarkersAndRoute()
    })
  } catch (e) {
    console.error('Map init error:', e)
    mapError.value = 'خطا در بارگذاری نقشه'
  }
}

function addMarkersAndRoute() {
  if (!neshanMap) return

  // Clear existing markers
  markers.forEach(m => neshanMap.removeLayer(m))
  markers = []

  const { ride, driverLocation, stops } = mapData.value
  console.log('addMarkersAndRoute:', { hasRide: !!ride, driverLocation, stopsCount: stops?.length })

  // Driver location marker
  if (driverLocation) {
    driverMarker = L.marker([driverLocation.lat, driverLocation.lng], {
      icon: L.divIcon({
        className: 'driver-marker',
        html: '<div style="width: 30px; height: 30px; background: #3b82f6; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center;"><i class="ti ti-navigation" style="color: white; font-size: 14px;"></i></div>',
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      })
    }).addTo(neshanMap)
    driverMarker.bindTooltip('موقعیت فعلی راننده')
    markers.push(driverMarker)
  }

  // Pickup marker
  if (ride.pickup_lat && ride.pickup_lng) {
    const pickupMarker = L.marker([ride.pickup_lat, ride.pickup_lng], {
      icon: L.divIcon({
        className: 'pickup-marker',
        html: '<div style="width: 30px; height: 30px; background: #22c55e; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center;"><i class="ti ti-map-pin" style="color: white; font-size: 14px;"></i></div>',
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      })
    }).addTo(neshanMap)
    pickupMarker.bindTooltip('مبدأ: ' + (ride.pickup_address || ''))
    markers.push(pickupMarker)
  }

  // Dropoff marker
  if (ride.dropoff_lat && ride.dropoff_lng) {
    const dropoffMarker = L.marker([ride.dropoff_lat, ride.dropoff_lng], {
      icon: L.divIcon({
        className: 'dropoff-marker',
        html: '<div style="width: 30px; height: 30px; background: #ef4444; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center;"><i class="ti ti-flag" style="color: white; font-size: 14px;"></i></div>',
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      })
    }).addTo(neshanMap)
    dropoffMarker.bindTooltip('مقصد: ' + (ride.dropoff_address || ''))
    markers.push(dropoffMarker)
  }


  for (const [kind,points] of [['مبدأ',ride.booking_details?.starts],['مقصد',ride.booking_details?.ends]]) {
    for (const [index,point] of (points || []).entries()) {
      if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) continue
      const marker = L.circleMarker([point.lat,point.lng],{radius:8,color:kind==='مبدأ'?'#16a34a':'#dc2626',fillOpacity:0.9}).addTo(neshanMap)
      const label = document.createElement('span')
      label.textContent = kind+' '+(index+1)+': '+(point.address || '')
      marker.bindTooltip(label)
      markers.push(marker)
    }
  }
  // Stops markers
  stops.forEach((stop, idx) => {
    if (stop.lat && stop.lng) {
      const stopMarker = L.marker([stop.lat, stop.lng], {
        icon: L.divIcon({
          className: 'stop-marker',
          html: `<div style="width: 24px; height: 24px; background: #06b6d4; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 11px; font-weight: bold;">${idx + 1}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        })
      }).addTo(neshanMap)
      stopMarker.bindTooltip(`توقف ${idx + 1}: ` + (stop.address || ''))
      markers.push(stopMarker)
    }
  })

  // Draw route polyline
  if (ride.route_polyline) {
    try {
      const coords = decodePolyline(ride.route_polyline)
      if (coords.length) {
        const polyline = L.polyline(coords, {
          color: '#3b82f6',
          weight: 4,
          opacity: 0.8,
          dashArray: '10, 10'
        }).addTo(neshanMap)
        markers.push(polyline)
      }
    } catch (e) {
      console.error('Polyline decode error:', e)
    }
  }

  // Fit bounds to show all markers
  fitBounds()
}

function decodePolyline(encoded) {
  const points = []
  let index = 0, lat = 0, lng = 0
  while (index < encoded.length) {
    let b, shift = 0, result = 0
    do {
      b = encoded.charCodeAt(index++) - 63
      result |= (b & 0x1f) << shift
      shift += 5
    } while (b >= 0x20)
    const dlat = ((result & 1) ? ~(result >> 1) : (result >> 1))
    lat += dlat

    shift = 0, result = 0
    do {
      b = encoded.charCodeAt(index++) - 63
      result |= (b & 0x1f) << shift
      shift += 5
    } while (b >= 0x20)
    const dlng = ((result & 1) ? ~(result >> 1) : (result >> 1))
    lng += dlng

    points.push([lat * 1e-5, lng * 1e-5])
  }
  return points
}

function fitBounds() {
  if (!neshanMap || markers.length === 0) {
    console.warn('fitBounds: no map or markers')
    return
  }
  const validMarkers = markers.filter(m => m.getLatLng && typeof m.getLatLng === 'function')
  if (validMarkers.length === 0) {
    console.warn('fitBounds: no valid markers with getLatLng')
    return
  }
  const group = L.featureGroup(validMarkers)
  if (group.getLayers().length) {
    neshanMap.fitBounds(group.getBounds(), { padding: [50, 50] })
    console.log('fitBounds: fitted to', validMarkers.length, 'markers')
  }
}

function centerDriver() {
  console.log('centerDriver called', neshanMap, mapData.value.driverLocation)
  if (!neshanMap) {
    console.warn('centerDriver: map not ready')
    return
  }
  if (!mapData.value.driverLocation) {
    console.warn('centerDriver: no driver location')
    return
  }
  const loc = mapData.value.driverLocation
  neshanMap.setView([loc.lat, loc.lng], 15)
  console.log('centerDriver: set view to', loc)
}

onMounted(()=>fetchData(1))
onBeforeUnmount(()=>{closeMapModal();mapModal?.dispose()})

</script>
