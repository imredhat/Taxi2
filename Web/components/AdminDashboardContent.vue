<template>
  <main>
    <div class="container-fluid mt-3">
      <!-- Page Title -->
      <div class="row mb-3">
        <div class="col-12">
          <h4 class="f-w-600 text-dark">داشبورد مدیریت پویش تاکسی</h4>
          <p class="text-secondary mb-0">خلاصه‌ای از وضعیت سیستم و آمار کلی</p>
        </div>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="row">
        <div class="col-12 text-center py-5">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">در حال بارگذاری...</span>
          </div>
        </div>
      </div>

      <!-- Error State -->
      <div v-if="error" class="row">
        <div class="col-12">
          <div class="alert alert-danger">
            خطا در بارگذاری داشبورد: {{ error }}
            <button class="btn btn-sm btn-outline-danger ms-2" @click="fetchStats">تلاش مجدد</button>
          </div>
        </div>
      </div>

      <!-- Stats Cards Row 1 -->
      <div v-if="!loading && !error" class="row">
        <!-- Total Rides -->
        <div class="col-6 col-md-4 col-lg-3 col-xl-2">
          <div class="card orders-provided-card h-100">
            <div class="card-body py-2 px-3">
              <i class="ph-bold ph-circle circle-bg-img"></i>
              <div>
                <p class="f-s-14 f-w-600 text-dark txt-ellipsis-1">🚗 کل سفرها</p>
                <h2 class="text-secondary-dark mb-0 f-s-24">{{ formatNumber(stats.totalRides) }}</h2>
              </div>
            </div>
          </div>
        </div>

        <!-- Active Drivers -->
        <div class="col-6 col-md-4 col-lg-3 col-xl-2">
          <div class="card bg-primary-300 product-sold-card h-100">
            <div class="card-body py-2 px-3">
              <div>
                <h5 class="text-primary-dark f-w-600 f-s-14">رانندگان فعال</h5>
                <p class="text-dark f-w-600 mb-0 mt-2 txt-ellipsis-1">
                  <i class="iconoir-calendar f-s-16 align-text-top me-2"></i>
                  اکنون آنلاین: {{ stats.activeDrivers.online }}
                </p>
              </div>
              <div class="my-2">
                <h4 class="text-primary-dark f-s-24">{{ stats.activeDrivers.total }}</h4>
              </div>
              <div class="custom-progress-container">
                <div class="progress-bar productive" :style="{ width: driverProgress.online + '%' }"></div>
                <div class="progress-bar middle" :style="{ width: driverProgress.inTrip + '%' }"></div>
                <div class="progress-bar idle" :style="{ width: driverProgress.offline + '%' }"></div>
              </div>
              <div class="progress-labels">
                <span>در سفر ({{ stats.activeDrivers.inTrip }})</span>
                <span>آنلاین ({{ stats.activeDrivers.online }})</span>
                <span>آفلاین ({{ stats.activeDrivers.offline }})</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Revenue -->
        <div class="col-6 col-md-4 col-lg-3 col-xl-2">
          <div class="card bg-danger-300 product-sold-card h-100">
            <div class="card-body py-2 px-3">
              <div>
                <h5 class="text-danger-dark f-w-600 f-s-14">درآمد امروز</h5>
                <div class="mt-1">
                  <h2 class="text-danger-dark mb-0 f-s-24">{{ formatCurrency(stats.revenueToday) }} تومان</h2>
                </div>
              </div>
              <div>
                <p class="mb-0 text-dark f-w-500 txt-ellipsis-1 mt-2 f-s-12">
                  نسبت به دیروز
                  <span class="badge bg-white-300 text-success-dark ms-2">+۱۲٪</span>
                </p>
              </div>
              <a class="bg-danger h-35 w-35 d-flex-center b-r-50 product-sold-icon" href="/panel/transactions">
                <i class="iconoir-arrow-right f-w-600 f-s-18"></i>
              </a>
            </div>
          </div>
        </div>

        <!-- Total Users -->
        <div class="col-6 col-md-4 col-lg-3 col-xl-2">
          <div class="card bg-success-300 product-sold-card h-100">
            <div class="card-body py-2 px-3">
              <div>
                <h5 class="text-success-dark f-w-600 f-s-14">کل مسافران</h5>
                <div class="mt-1">
                  <h2 class="text-success-dark mb-0 f-s-24">{{ formatNumber(stats.totalPassengers) }}</h2>
                </div>
              </div>
              <div>
                <p class="mb-0 text-dark f-w-500 txt-ellipsis-1 mt-2 f-s-12">
                  ثبت‌نام جدید امروز
                  <span class="badge bg-white-300 text-success-dark ms-2">{{ stats.newPassengersToday }}</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Active Rides Now -->
        <div class="col-6 col-md-4 col-lg-3 col-xl-2">
          <div class="card bg-warning-300 product-sold-card h-100">
            <div class="card-body py-2 px-3">
              <div>
                <h5 class="text-warning-dark f-w-600 f-s-14">سفرهای فعال</h5>
                <div class="mt-1">
                  <h2 class="text-warning-dark mb-0 f-s-24">{{ stats.activeRidesNow }}</h2>
                </div>
              </div>
              <div>
                <p class="mb-0 text-dark f-w-500 txt-ellipsis-1 mt-2 f-s-12">
                  در حال انجام
                  <span class="badge bg-white-300 text-warning-dark ms-2">لحظه‌ای</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Pending Requests -->
        <div class="col-6 col-md-4 col-lg-3 col-xl-2">
          <div class="card bg-info-300 product-sold-card h-100">
            <div class="card-body py-2 px-3">
              <div>
                <h5 class="text-info-dark f-w-600 f-s-14">درخواست‌های در انتظار</h5>
                <div class="mt-1">
                  <h2 class="text-info-dark mb-0 f-s-24">{{ stats.pendingRequests }}</h2>
                </div>
              </div>
              <div>
                <p class="mb-0 text-dark f-w-500 txt-ellipsis-1 mt-2 f-s-12">
                  بدون راننده
                  <span class="badge bg-white-300 text-info-dark ms-2">فوری</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Charts Row -->
      <div v-if="!loading && !error" class="row mt-3">
        <!-- Ride Overview Chart -->
        <div class="col-md-7 col-lg-8">
          <div class="card">
            <div class="card-header d-flex justify-content-between align-items-center">
              <h6 class="f-w-600 mb-0">نمودار سفرهای هفته اخیر</h6>
              <div class="dropdown">
                <a
                  aria-expanded="false"
                  class="text-dark"
                  data-bs-toggle="dropdown"
                  href="#"
                  role="button"
                >
                  <i class="iconoir-align-left f-s-20 f-w-600 text-dark-dark"></i>
                  <i class="ti ti-chevron-down ms-1 f-s-18 align-top"></i>
                </a>
                <ul class="dropdown-menu dropdown-menu-end">
                  <li><a class="dropdown-item" href="#">هفته گذشته</a></li>
                  <li><a class="dropdown-item" href="#">ماه گذشته</a></li>
                  <li><a class="dropdown-item" href="#">سه ماه گذشته</a></li>
                </ul>
              </div>
            </div>
            <div class="card-body p-0">
              <div>
                <div ref="rideOverviewChart"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Recent Rides -->
        <div class="col-md-5 col-lg-4">
          <div class="card order-detail-card">
            <div class="pt-3">
              <h5 class="pa-s-20">سفرهای اخیر</h5>
            </div>
            <div class="card-body py-2 px-3">
              <ul class="order-content-list">
                <li v-for="ride in tables.recentRides" :key="ride.id" :class="statusClass(ride.status)">
                  <div class="d-flex align-items-center justify-content-between">
                    <h6 class="text-success-dark f-w-600 mb-0">🚗 {{ shortId(ride.id) }}</h6>
                    <span :class="statusBadgeClass(ride.status)">{{ statusLabel(ride.status) }}</span>
                  </div>
                  <div>
                    <p class="text-success mb-0 txt-ellipsis-2">
                      {{ ride.pickup }} → {{ ride.dropoff }} - {{ formatCurrency(ride.fare) }} تومان
                    </p>
                    <small class="text-muted">{{ formatDate(ride.createdAt) }}</small>
                  </div>
                </li>
                <li v-if="tables.recentRides.length === 0" class="text-center text-muted py-3">
                  السفرهای اخیری وجود ندارد
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <!-- Second Row -->
      <div v-if="!loading && !error" class="row mt-3">
        <!-- Top Drivers -->
        <div class="col-lg-7 col-xxl-5">
          <div class="p-3">
            <h5>رانندگان برتر</h5>
          </div>
          <div class="card">
            <div class="card-body px-0">
              <div class="table-responsive app-scroll">
                <table class="table align-middle top-products-table mb-0">
                  <thead>
                    <tr>
                      <th scope="col">راننده</th>
                      <th scope="col">سفرها</th>
                      <th scope="col">درآمد</th>
                      <th scope="col">امتیاز</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="driver in tables.topDrivers" :key="driver.name">
                      <td>
                        <div class="d-flex align-items-center">
                          <h6 class="mb-0">{{ driver.name }}</h6>
                        </div>
                      </td>
                      <td>
                        <span class="badge text-light-success f-s-12 f-w-700">{{ driver.rides }}</span>
                      </td>
                      <td class="f-w-600 text-dark">{{ formatCurrencyShort(driver.earnings) }}</td>
                      <td class="text-warning-dark f-w-600">
                        <i class="iconoir-star-solid text-warning me-1"></i>
                        {{ driver.rating.toFixed(1) }}
                      </td>
                    </tr>
                    <tr v-if="tables.topDrivers.length === 0">
                      <td colspan="4" class="text-center text-muted py-3">داده‌ای وجود ندارد</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <!-- Ride Categories -->
        <div class="col-md-6 col-xxl-4">
          <div class="p-3">
            <h5>انواع سفر (۳۰ روز اخیر)</h5>
          </div>
          <div class="card product-category-card">
            <div class="card-body py-2 px-3">
              <div class="d-flex justify-content-between align-items-center">
                <div class="dropdown">
                  <a
                    aria-expanded="false"
                    class="text-dark"
                    data-bs-toggle="dropdown"
                    href="#"
                    role="button"
                  >
                    <i class="iconoir-align-left f-s-20 f-w-600 text-dark-dark"></i>
                    <i class="ti ti-chevron-down ms-1 f-s-18 align-top"></i>
                  </a>
                  <ul class="dropdown-menu dropdown-menu-end">
                    <li><a class="dropdown-item" href="#">امروز</a></li>
                    <li><a class="dropdown-item" href="#">هفته گذشته</a></li>
                    <li><a class="dropdown-item" href="#">ماه گذشته</a></li>
                  </ul>
                </div>
              </div>
              <ul class="product-category-list mt-3">
                <li v-for="cat in charts.rideCategories" :key="cat.type" :class="categoryBgClass(cat.type)">
                  <div>
                    <h6 :class="categoryTextClass(cat.type)" class="mb-0">{{ cat.label }}</h6>
                  </div>
                  <div class="text-dark f-w-600 ms-2 flex-shrink-0">
                    {{ formatNumber(cat.count) }}
                    <span class="badge bg-white-300 f-w-700" :class="categoryBadgeClass(cat.type)">{{ cat.percentage }}٪</span>
                  </div>
                </li>
                <li v-if="charts.rideCategories.length === 0" class="text-center text-muted py-3">داده‌ای وجود ندارد</li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Financial Summary -->
        <div class="col-md-6 col-xxl-3">
          <div class="p-3">
            <h5>خلاصه مالی امروز</h5>
          </div>
          <div class="card transaction-card">
            <div class="card-body py-2 px-3">
              <div class="text-center">
                <h4 class="text-success-dark mb-2">گزارش مالی امروز</h4>
                <p class="mb-0 f-w-600 text-success d-inline transaction-txt">
                  وضعیت مالی سیستم
                </p>
              </div>

              <div class="custom-divider"></div>

              <div class="d-flex justify-content-between mb-3">
                <div>
                  <p class="text-dark f-w-500 mb-0">
                    <i class="iconoir-dollar-circle f-s-16 align-text-top me-2"></i>
                    کل درآمد
                  </p>
                  <h6 class="text-success-dark">{{ formatCurrency(tables.financialSummary.driverShare + tables.financialSummary.platformShare + tables.financialSummary.companyShare) }} تومان</h6>
                </div>
                <div>
                  <p class="text-dark f-w-500 mb-0">
                    <i class="iconoir-credit-cards f-s-16 align-text-top me-2"></i>
                    سهم رانندگان
                  </p>
                  <h6 class="text-primary-dark">{{ formatCurrency(tables.financialSummary.driverShare) }} تومان</h6>
                </div>
              </div>

              <div class="d-flex justify-content-between">
                <div>
                  <p class="text-dark f-w-500 mb-0">
                    <i class="iconoir-wallet f-s-16 align-text-top me-2"></i>
                    سهم سیستم
                  </p>
                  <h6 class="text-warning-dark">{{ formatCurrency(tables.financialSummary.platformShare) }} تومان</h6>
                </div>
                <div>
                  <p class="text-dark f-w-500 mb-0">
                    <i class="iconoir-calendar f-s-16 align-text-top me-2"></i>
                    برداشت‌های معلق
                  </p>
                  <h6 class="text-danger-dark">{{ formatCurrency(tables.financialSummary.pendingWithdrawals) }} تومان</h6>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Third Row -->
      <div v-if="!loading && !error" class="row mt-3">
        <!-- Support Tickets -->
        <div class="col-md-6 col-xxl-4">
          <div class="p-3">
            <h5>تیکت‌های پشتیبانی اخیر</h5>
          </div>
          <div class="card">
            <div class="card-body py-2 px-3">
              <ul class="order-content-list">
                <li v-for="ticket in tables.supportTickets" :key="ticket.id" :class="ticketBgClass(ticket.status)">
                  <div class="d-flex align-items-center justify-content-between">
                    <h6 :class="ticketTextClass(ticket.status)" class="f-w-600 mb-0">📧 {{ shortId(ticket.id) }}</h6>
                    <span :class="ticketBadgeClass(ticket.status)">{{ ticketLabel(ticket.status) }}</span>
                  </div>
                  <div>
                    <p :class="ticketTextClass(ticket.status)" class="mb-0 txt-ellipsis-2">
                      {{ ticket.subject }} - {{ ticket.user }}
                    </p>
                    <small class="text-muted">{{ formatDate(ticket.createdAt) }}</small>
                  </div>
                </li>
                <li v-if="tables.supportTickets.length === 0" class="text-center text-muted py-3">
                  تیکت جدیدی وجود ندارد
                </li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Revenue Chart -->
        <div class="col-md-6 col-xxl-4">
          <div class="p-3">
            <h5>درآمد ماهانه</h5>
          </div>
          <div class="card">
            <div class="card-body py-2 px-3">
              <div>
                <div ref="monthlyRevenueChart"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Driver Rating Overview -->
        <div class="col-md-6 col-xxl-4">
          <div class="p-3">
            <h5>توزیع امتیازات رانندگان</h5>
          </div>
          <div class="card">
            <div class="card-body py-2 px-3">
              <div>
                <div ref="driverRatingChart"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>

<script setup>
import { onMounted, ref, nextTick } from 'vue'
import { useApi } from '~/composables/useApi'

const { apiFetch, errorMessage } = useApi()

const loading = ref(true)
const error = ref(null)
const stats = ref({})
const charts = ref({})
const tables = ref({})

// Chart refs
const rideOverviewChartRef = ref(null)
const monthlyRevenueChartRef = ref(null)
const driverRatingChartRef = ref(null)

// Chart instances
let rideChart = null
let revenueChart = null
let ratingChart = null

async function fetchStats() {
  loading.value = true
  error.value = null
  try {
    const res = await apiFetch('/api/admin/dashboard/stats')
    if (!res.ok) throw new Error('خطا در دریافت داده‌ها')
    const data = await res.json()
    stats.value = data.stats
    charts.value = data.charts
    tables.value = data.tables
    nextTick(() => renderCharts())
  } catch (err) {
    error.value = errorMessage(err)
    console.error('Dashboard fetch error:', err)
  } finally {
    loading.value = false
  }
}

function renderCharts() {
  if (typeof ApexCharts === 'undefined') {
    setTimeout(renderCharts, 100)
    return
  }

  // Destroy existing charts
  if (rideChart) rideChart.destroy()
  if (revenueChart) revenueChart.destroy()
  if (ratingChart) ratingChart.destroy()

  // Ride Overview Chart
  if (rideOverviewChartRef.value) {
    rideChart = new ApexCharts(rideOverviewChartRef.value, {
      series: [{ name: 'سفرها', data: charts.value.weeklyRides?.map(d => d.count) || [] }],
      chart: { type: 'area', height: 350, toolbar: { show: false } },
      colors: ['#6366f1'],
      dataLabels: { enabled: false },
      stroke: { curve: 'smooth', width: 2 },
      xaxis: { categories: charts.value.weeklyRides?.map(d => d.day) || [] },
      yaxis: { title: { text: 'تعداد سفر' } },
      fill: { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.7, opacityTo: 0.3 } },
      tooltip: { y: { formatter: (val) => val + ' سفر' } }
    })
    rideChart.render()
  }

  // Monthly Revenue Chart
  if (monthlyRevenueChartRef.value) {
    revenueChart = new ApexCharts(monthlyRevenueChartRef.value, {
      series: [{ name: 'درآمد (میلیون تومان)', data: charts.value.monthlyRevenue?.map(d => d.revenue) || [] }],
      chart: { type: 'bar', height: 250, toolbar: { show: false } },
      colors: ['#22c55e'],
      plotOptions: { bar: { borderRadius: 4 } },
      dataLabels: { enabled: false },
      xaxis: { categories: charts.value.monthlyRevenue?.map(d => d.month) || [] },
      yaxis: { title: { text: 'میلیون تومان' } }
    })
    revenueChart.render()
  }

  // Driver Rating Chart
  if (driverRatingChartRef.value) {
    ratingChart = new ApexCharts(driverRatingChartRef.value, {
      series: [
        charts.value.driverRatings?.five || 0,
        charts.value.driverRatings?.four || 0,
        charts.value.driverRatings?.three || 0,
        charts.value.driverRatings?.two || 0,
        charts.value.driverRatings?.one || 0
      ],
      chart: { type: 'donut', height: 250 },
      labels: ['۵ ستاره', '۴ ستاره', '۳ ستاره', '۲ ستاره', '۱ ستاره'],
      colors: ['#22c55e', '#6366f1', '#f59e0b', '#f97316', '#ef4444'],
      dataLabels: { enabled: true },
      legend: { position: 'bottom' }
    })
    ratingChart.render()
  }
}

// Helpers
function formatNumber(num) {
  if (num === null || num === undefined) return '۰'
  return new Intl.NumberFormat('fa-IR').format(num)
}

function formatCurrency(num) {
  if (num === null || num === undefined) return '۰'
  // Convert from Rial to Toman (divide by 10)
  const toman = Math.round(Number(num) / 10)
  return new Intl.NumberFormat('fa-IR').format(toman)
}

function formatCurrencyShort(num) {
  if (num === null || num === undefined) return '۰'
  const toman = Math.round(Number(num) / 10)
  if (toman >= 1000000) {
    return (toman / 1000000).toFixed(1) + 'M'
  }
  if (toman >= 1000) {
    return (toman / 1000).toFixed(1) + 'K'
  }
  return new Intl.NumberFormat('fa-IR').format(toman)
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

function shortId(uuid) {
  if (!uuid) return ''
  return '#' + uuid.slice(0, 8).toUpperCase()
}

function statusClass(status) {
  const map = {
    completed: 'bg-success-300',
    in_progress: 'bg-info-300',
    arriving: 'bg-info-300',
    arrived: 'bg-info-300',
    accepted: 'bg-info-300',
    cancelled: 'bg-danger-300',
    expired: 'bg-danger-300',
    pending: 'bg-warning-300',
    searching: 'bg-warning-300'
  }
  return map[status] || ''
}

function statusBadgeClass(status) {
  const map = {
    completed: 'badge text-light-success me-2',
    in_progress: 'badge text-light-info me-2',
    arriving: 'badge text-light-info me-2',
    arrived: 'badge text-light-info me-2',
    accepted: 'badge text-light-info me-2',
    cancelled: 'badge text-light-danger me-2',
    expired: 'badge text-light-danger me-2',
    pending: 'badge text-light-warning me-2',
    searching: 'badge text-light-warning me-2'
  }
  return map[status] || 'badge text-light-secondary me-2'
}

function statusLabel(status) {
  const map = {
    completed: 'تکمیل شد',
    in_progress: 'در حال انجام',
    arriving: 'در حال رسیدن',
    arrived: 'رسیده',
    accepted: 'پذیرفته شد',
    cancelled: 'لغو شد',
    expired: 'منقضی شد',
    pending: 'در انتظار',
    searching: 'جستجوی راننده'
  }
  return map[status] || status
}

function categoryBgClass(type) {
  const map = {
    normal: 'bg-info-300',
    intercity: 'bg-primary-300',
    scheduled: 'bg-warning-300',
    shared: 'bg-danger-300',
    airport: 'bg-secondary-300'
  }
  return map[type] || ''
}

function categoryTextClass(type) {
  const map = {
    normal: 'text-info-dark',
    intercity: 'text-primary-dark',
    scheduled: 'text-warning-dark',
    shared: 'text-danger-dark',
    airport: 'text-secondary-dark'
  }
  return map[type] || ''
}

function categoryBadgeClass(type) {
  const map = {
    normal: 'text-info-dark',
    intercity: 'text-primary-dark',
    scheduled: 'text-warning-dark',
    shared: 'text-danger-dark',
    airport: 'text-secondary-dark'
  }
  return map[type] || ''
}

function ticketBgClass(status) {
  const map = {
    open: 'bg-warning-300',
    in_progress: 'bg-info-300',
    waiting_user: 'bg-primary-300',
    resolved: 'bg-success-300',
    closed: 'bg-secondary-300'
  }
  return map[status] || ''
}

function ticketTextClass(status) {
  const map = {
    open: 'text-warning-dark',
    in_progress: 'text-info-dark',
    waiting_user: 'text-primary-dark',
    resolved: 'text-success-dark',
    closed: 'text-secondary-dark'
  }
  return map[status] || ''
}

function ticketBadgeClass(status) {
  const map = {
    open: 'badge text-light-warning me-2',
    in_progress: 'badge text-light-info me-2',
    waiting_user: 'badge text-light-primary me-2',
    resolved: 'badge text-light-success me-2',
    closed: 'badge text-light-secondary me-2'
  }
  return map[status] || ''
}

function ticketLabel(status) {
  const map = {
    open: 'باز',
    in_progress: 'در حال بررسی',
    waiting_user: 'منتظر کاربر',
    resolved: 'حل شده',
    closed: 'بسته شد'
  }
  return map[status] || status
}

// Computed driver progress percentages
const driverProgress = ref({ online: 0, inTrip: 0, offline: 0 })

function updateDriverProgress() {
  const total = stats.value.activeDrivers?.total || 1
  driverProgress.value.online = Math.round((stats.value.activeDrivers?.online || 0) / total * 100)
  driverProgress.value.inTrip = Math.round((stats.value.activeDrivers?.inTrip || 0) / total * 100)
  driverProgress.value.offline = Math.round((stats.value.activeDrivers?.offline || 0) / total * 100)
}

// Watch stats for progress updates
import { watch } from 'vue'
watch(stats, updateDriverProgress, { deep: true })

onMounted(() => {
  fetchStats()
})
</script>