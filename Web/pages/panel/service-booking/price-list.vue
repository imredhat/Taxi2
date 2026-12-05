<template>
  <AdminPricingPage
    title="لیست قیمت خدمات بین شهری"
    subtitle="مدیریت تعرفه‌های سرویس‌های بین شهری"
    api-endpoint="intercity-pricing"
    :columns="[
      { key: 'origin_city', label: 'شهر مبدأ' },
      { key: 'destination_city', label: 'شهر مقصد' },
      { key: 'car_class', label: 'کلاس خودرو', format: vehiclePackageLabel },
      { key: 'base_fare', label: 'کرایه پایه', format: v => Number(v).toLocaleString('fa-IR') + ' ریال' },
      { key: 'per_km_rate', label: 'نرخ هر کیلومتر', format: v => Number(v).toLocaleString('fa-IR') },
      { key: 'min_fare', label: 'حداقل کرایه', format: v => Number(v).toLocaleString('fa-IR') },
      { key: 'is_active', label: 'وضعیت', type: 'badge', badgeClass: v => v ? 'bg-success' : 'bg-secondary', format: v => v ? 'فعال' : 'غیرفعال' }
    ]"
    :form-fields="[
      { key: 'origin_city', label: 'شهر مبدأ', col: 'col-md-6' },
      { key: 'destination_city', label: 'شهر مقصد', col: 'col-md-6' },
      { key: 'car_class', label: 'کلاس خودرو', type: 'select', col: 'col-md-6', options: vehicleClassOptions },
      { key: 'base_fare', label: 'کرایه پایه (ریال)', type: 'number', col: 'col-md-6' },
      { key: 'per_km_rate', label: 'نرخ هر کیلومتر (ریال)', type: 'number', col: 'col-md-6' },
      { key: 'min_fare', label: 'حداقل کرایه (ریال)', type: 'number', col: 'col-md-6' }
    ]"
    :default-form="{ origin_city: '', destination_city: '', car_class: 'eco_intercity', base_fare: 0, per_km_rate: 0, min_fare: 0, is_active: true }"
  />
</template>

<script setup>
import { vehicleClassOptions, vehiclePackageLabel } from '~/utils/vehicleClasses'
definePageMeta({ layout: 'admin' })
useHead({ title: 'پویش تاکسی | لیست قیمت خدمات بین شهری' })
</script>