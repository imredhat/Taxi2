<template>
  <div class="source-content">

    <section v-if="cms.visibility['about']" id="about" class="content-section">
      <div class="content-width about-layout">
        <div><span class="kicker">{{ cms.copy["span-001"] }}</span><h2>{{ cms.copy["h2-002"] }}<br>{{ cms.copy["h2-003"] }}</h2><p class="lead">{{ cms.copy["p-004"] }}</p><a class="text-link" :href="cms.attrs['field-001']['href']">{{ cms.copy["a-005"] }}</a></div>
        <div><p>{{ cms.copy["p-006"] }}</p><p>{{ cms.copy["p-007"] }}</p><p class="office-note">{{ cms.copy["p-008"] }}</p></div>
      </div>
    </section>

    <BookingDialog ref="bookingModal" />

    <section v-if="cms.visibility['all-vehicles']" id="all-vehicles" class="content-section">
      <div class="content-width"><span class="kicker">{{ cms.copy["span-009"] }}</span><h2>{{ cms.copy["h2-010"] }}</h2><p class="section-lead">{{ cms.copy["p-011"] }}</p><div class="package-tabs" role="tablist" :aria-label="cms.attrs['field-002']['aria-label']" @keydown="navigatePackageTabs">
          <button v-for="(group, index) in packageGroups" :id="`package-tab-${group.id}`" :key="group.id" role="tab" type="button" :aria-selected="selectedPackage === index" :aria-controls="`package-panel-${group.id}`" :tabindex="selectedPackage === index ? 0 : -1" :class="{ active: selectedPackage === index }" @click="selectedPackage = index">{{ group.label }}</button>
        </div>
        <div v-for="(group, groupIndex) in packageGroups" :id="`package-panel-${group.id}`" :key="group.id" role="tabpanel" :aria-labelledby="`package-tab-${group.id}`" :hidden="selectedPackage !== groupIndex" tabindex="0" class="package-panel">
          <div class="package-heading"><h3>{{ group.title }}</h3><span>{{ group.label }}</span></div>
          <div class="vehicle-grid"><article v-for="vehicleIndex in group.vehicles" :key="vehicles[vehicleIndex]" class="vehicle-item"><figure class="package-photo"><img :src="vehiclePhotos[vehicleIndex].image" :alt="vehiclePhotos[vehicleIndex].model" width="660" height="420" loading="lazy"><figcaption>{{ cms.copy["figcaption-012"] }}{{ vehiclePhotos[vehicleIndex].model }}</figcaption></figure><span class="vehicle-index">{{ String(vehicleIndex + 1).padStart(2, '0') }}</span><h3>{{ vehicles[vehicleIndex] }}</h3><a :href="cms.attrs['field-003']['href']" @click.prevent="openBooking(undefined, undefined, vehicles[vehicleIndex])">{{ cms.copy["a-013"] }}</a></article></div>
        </div><details class="package-image-credits"><summary>{{ cms.copy["summary-014"] }}</summary><ul><li v-for="photo in vehiclePhotos" :key="photo.file"><a :href="photo.source" target="_blank" rel="noopener">{{ photo.model }}{{ cms.copy["a-015"] }}{{ photo.author }}</a><span>{{ cms.copy["span-016"] }}</span><a :href="photo.licenseUrl" target="_blank" rel="noopener">{{ photo.license }}</a></li></ul></details><div class="insurance-note"><h3>{{ cms.copy["h3-017"] }}</h3><p>{{ cms.copy["p-018"] }}</p><p>{{ cms.copy["p-019"] }}</p><p>{{ cms.copy["p-020"] }}</p></div></div>
    </section>

    <section v-if="cms.visibility['reasons']" id="reasons" class="content-section reasons-section"><div class="content-width"><span class="kicker">{{ cms.copy["span-021"] }}</span><h2>{{ cms.copy["h2-022"] }}</h2><div class="reason-grid"><article v-for="reason in reasons" :key="reason.title"><h3>{{ reason.title }}</h3><p>{{ reason.text }}</p></article></div></div></section>

    <section v-if="cms.visibility['pricing']" id="pricing" class="content-section"><div class="content-width"><span class="kicker">{{ cms.copy["span-023"] }}</span><h2>{{ cms.copy["h2-024"] }}</h2><p class="section-lead">{{ cms.copy["p-025"] }}</p><div class="tariff-grid"><article v-for="tariff in tariffs" :key="tariff.name" class="tariff"><header><span>{{ tariff.basis }}</span><h3>{{ tariff.name }}</h3></header><dl><div v-for="(label, index) in tariffLabels" :key="label"><dt>{{ label }}</dt><dd>{{ tariff.values[index] }}</dd></div></dl><a class="text-link" :href="sourceLink('تنوع خودرو و نحوه محاسبه کرایه')">{{ cms.copy["a-026"] }}</a></article></div><div class="insurance-note"><p>{{ cms.copy["p-027"] }}</p><p><strong>{{ cms.copy["strong-028"] }}</strong>{{ cms.copy["p-029"] }}</p></div></div></section>

    <section v-if="cms.visibility['testimonials']" id="testimonials" class="content-section stories-section">
      <div class="content-width">
        <span class="kicker">{{ cms.copy["span-030"] }}</span><h2>{{ cms.copy["h2-031"] }}</h2>
        <div class="review-carousel" role="region" tabindex="0" aria-roledescription="کاروسل" :aria-label="cms.attrs['field-004']['aria-label']" @keydown.left.prevent="changeReview(1)" @keydown.right.prevent="changeReview(-1)" @touchstart.passive="reviewTouchStart = $event.changedTouches[0].clientX" @touchend.passive="swipeReview">
          <div class="review-window"><div class="review-track" :style="{ transform: `translateX(${reviewIndex * 100}%)` }">
            <article v-for="(review, index) in reviews" :key="review.name" class="review-slide" :aria-hidden="reviewIndex !== index" :inert="reviewIndex !== index">
              <img :src="review.image" :alt="cms.attrs['field-005']['alt']" width="180" height="180" loading="lazy">
              <blockquote><span aria-hidden="true">{{ cms.copy["span-032"] }}</span><p>{{ review.text }}</p><div class="review-person">{{ review.name }}</div><small>{{ cms.copy["small-033"] }}</small></blockquote>
            </article>
          </div></div>
          <div class="review-controls"><button type="button" :aria-label="cms.attrs['field-006']['aria-label']" @click="changeReview(-1)">{{ cms.copy["button-034"] }}</button><div class="review-dots"><button v-for="(review, index) in reviews" :key="review.name" type="button" :class="{ active: reviewIndex === index }" :aria-label="`نمایش نظر ${review.name}`" :aria-pressed="reviewIndex === index" @click="reviewIndex = index"></button></div><button type="button" :aria-label="cms.attrs['field-007']['aria-label']" @click="changeReview(1)">{{ cms.copy["button-035"] }}</button><span aria-live="polite">{{ new Intl.NumberFormat('fa-IR').format(reviewIndex + 1) }} / {{ new Intl.NumberFormat('fa-IR').format(reviews.length) }}</span></div>
        </div>
        <h3 class="stats-title">{{ cms.copy["h3-037"] }}</h3>
        <div ref="statsElement" class="source-stats"><div v-for="(stat, index) in stats" :key="stat.label"><strong :aria-label="new Intl.NumberFormat('fa-IR').format(stat.target)">{{ new Intl.NumberFormat('fa-IR').format(counterValues[index]) }}</strong><span>{{ stat.label }}</span></div></div>
        <p class="small-note">{{ cms.copy["p-038"] }}</p>
      </div>
    </section>

    <section v-if="cms.visibility['cooperation']" id="cooperation" class="content-section cooperation-section"><div class="content-width cooperation-layout"><div><span class="kicker">{{ cms.copy["span-039"] }}</span><h2>{{ cms.copy["h2-040"] }}</h2><p>{{ cms.copy["p-041"] }}</p></div><a class="action-button" :href="sourceLink('درخواست همکاری')">{{ cms.copy["a-042"] }}</a></div></section>

    <section v-if="cms.visibility['blog']" id="blog" class="content-section"><div class="content-width"><span class="kicker">{{ cms.copy["span-043"] }}</span><h2>{{ cms.copy["h2-044"] }}</h2><div class="post-grid"><article v-for="(post, index) in posts" :key="post.title"><a :href="post.publicPath || '/blog/' + post.slug"><div class="post-photo"><img :src="post.thumbnail || post.cover || postImages[index % postImages.length]" alt="" loading="lazy" width="600" height="320"><span>{{ cms.copy["span-045"] }}</span></div><small>{{ formatBlogDate(post.publishedLocal || post.date) }}{{ cms.copy["small-046"] }}</small><h3>{{ post.title }}</h3><span class="text-link">{{ cms.copy["span-047"] }}</span></a></article></div></div></section>

  </div>
</template>

<script setup>
import { compareBlogPosts, formatBlogDate } from '~/utils/blog'
defineExpose({ openBooking })
const cms = await useCmsDocument('home-sections')

import BookingDialog from '~/components/BookingDialog.vue'
const { vehicles, vehiclePhotos } = await useCmsDocument('vehicles')
import { serviceHref as sourceLink } from '~/data/service-navigation'

const packageGroups = cms.packageGroups
const selectedPackage = ref(0)
function navigatePackageTabs(event) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const count = packageGroups.length
  selectedPackage.value = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : (selectedPackage.value + (event.key === 'ArrowLeft' ? 1 : -1) + count) % count
  const tab = document.getElementById('package-tab-' + packageGroups[selectedPackage.value].id)
  tab?.focus({ preventScroll: true })
  tab?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
}

const reasons = cms.reasons
const tariffLabels = cms.tariffLabels
const tariffs = cms.tariffs
const reviews = cms.reviews
const stats = cms.stats
const posts = Object.values(useNuxtData('cms-site').data.value.documents).filter(doc => doc.kind === 'post').map(doc => doc.content).sort(compareBlogPosts).slice(0,6)
const postImages = cms.postImages
const reviewIndex = ref(0)
let reviewTouchStart = 0
function changeReview(direction) { reviewIndex.value = (reviewIndex.value + direction + reviews.length) % reviews.length }
function swipeReview(event) { const delta = event.changedTouches[0].clientX - reviewTouchStart; if (Math.abs(delta) > 45) changeReview(delta > 0 ? 1 : -1) }
const statsElement = ref(null)
const counterValues = ref(stats.map(() => 0))
let statsObserver
let counterFrame
function animateStats() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { counterValues.value = stats.map(stat => stat.target); return }
  const start = performance.now()
  function tick(time) {
    const progress = Math.min((time - start) / 1100, 1)
    const eased = 1 - Math.pow(1 - progress, 3)
    counterValues.value = stats.map(stat => Math.round(stat.target * eased))
    if (progress < 1) counterFrame = requestAnimationFrame(tick)
  }
  counterFrame = requestAnimationFrame(tick)
}
onMounted(() => {
  if (!statsElement.value) return
  if (!('IntersectionObserver' in window)) { animateStats(); return }
  statsObserver = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { statsObserver.disconnect(); animateStats() }
  }, { threshold: 0.25 })
  statsObserver.observe(statsElement.value)
})
const bookingModal = ref(null)
function openBooking(...args) { bookingModal.value?.openBooking(...args) }
onBeforeUnmount(() => { statsObserver?.disconnect(); cancelAnimationFrame(counterFrame) })
</script>

<style scoped>
.package-photo{position:relative;margin:-24px -24px 20px;width:calc(100% + 48px);aspect-ratio:1.65;background:#edf2ef;overflow:hidden;border-radius:7px 7px 0 0}.package-photo img{display:block;width:100%;height:100%;object-fit:contain}.package-photo figcaption{position:absolute;right:10px;bottom:10px;max-width:calc(100% - 20px);padding:4px 8px;border-radius:4px;background:#fffffff0;color:#42594d;font-size:9px}.package-image-credits{margin-top:20px;font-size:10px;color:#66766f}.package-image-credits summary{cursor:pointer}.package-image-credits ul{padding-right:18px;line-height:2}.package-image-credits a{color:inherit}.vehicle-item{overflow:hidden}@media(max-width:640px){.package-photo{margin:-20px -20px 20px;width:calc(100% + 40px)}}

.package-tabs{display:flex;gap:6px;overflow-x:auto;padding:0 0 12px;margin:30px 0 0;border-bottom:1px solid var(--line);scrollbar-width:thin}.package-tabs button{flex:0 0 auto;min-height:48px;padding:10px 22px;border:1px solid transparent;border-radius:8px 8px 0 0;color:#66766f;background:transparent;font:700 12px Estedad,Tahoma,sans-serif;cursor:pointer}.package-tabs button:hover{background:#edf4ef;color:#0b5d47}.package-tabs button.active{color:#fff;background:#0b5d47}.package-panel{padding:25px 0 0;min-height:270px}.package-panel[hidden]{display:none}.package-heading{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:20px}.package-heading h3{font-size:20px;margin:0}.package-heading>span{font-size:11px;color:#0b5d47}.package-panel .vehicle-grid{grid-template-columns:repeat(3,minmax(0,1fr))}@media(max-width:980px){.package-panel .vehicle-grid{grid-template-columns:1fr 1fr}}@media(max-width:640px){.package-tabs button{padding:10px 16px;font-size:11px}.package-heading h3{font-size:17px}.package-panel .vehicle-grid{grid-template-columns:1fr}.package-panel{min-height:0}}

.booking-dialog{border:0;border-radius:18px;width:min(1060px,calc(100% - 32px));max-height:90dvh;overflow:auto;padding:30px;background:#f8faf8;color:#10231d;font-family:Estedad,Tahoma,sans-serif;overscroll-behavior:contain}.booking-dialog::backdrop{background:#081913b8;backdrop-filter:blur(8px)}.dialog-heading{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:25px;border-bottom:1px solid #dce5df;padding-bottom:20px}.dialog-heading h2{font-size:25px;margin:8px 0}.dialog-close{width:42px;height:42px;border:0;background:#e6eeea;color:#10231d;border-radius:50%;font-size:26px;cursor:pointer}.booking-dialog .booking-layout{grid-template-columns:.65fr 1.35fr;gap:35px}.booking-dialog .booking-layout h2{font-size:27px}.booking-dialog .booking-layout p{font-size:12px}.review-carousel{max-width:940px;margin:35px auto 0}.review-window{overflow:hidden}.review-track{display:flex;transition:transform .55s cubic-bezier(.22,1,.36,1)}.review-slide{flex:0 0 100%;min-width:0;display:grid;grid-template-columns:180px 1fr;gap:45px;align-items:center;padding:20px 0 30px}.review-slide>img{width:180px;height:180px;object-fit:contain;border-radius:50%;background:#e1ebdf}.review-slide blockquote{min-width:0}.review-slide blockquote p{font-size:18px;line-height:2.2}.review-person{font-size:14px;font-weight:800}.review-slide small{display:block;margin-top:8px;font-size:10px;color:#66766f}.review-controls{display:flex;justify-content:center;align-items:center;gap:18px}.review-controls>button{width:42px;height:42px;border:1px solid #cbd9d0;border-radius:50%;background:white;color:#0b5d47;font-size:19px;cursor:pointer}.review-controls>span{font-size:11px;color:#66766f}.review-dots{display:flex;gap:8px}.review-dots button{width:10px;height:10px;padding:0;border:0;border-radius:50%;background:#c6d5cb;cursor:pointer}.review-dots button.active{background:#0b5d47}.source-stats strong{font-variant-numeric:tabular-nums;min-width:120px}
@media(max-width:760px){.booking-dialog .booking-layout{grid-template-columns:1fr}.booking-dialog .booking-layout>div:first-child{display:none}.booking-dialog{padding:22px}.review-slide{grid-template-columns:1fr;text-align:center;gap:15px}.review-slide>img{width:110px;height:110px;margin:auto}.review-slide blockquote p{font-size:15px}.review-slide blockquote>span{height:45px}}
@media(prefers-reduced-motion:reduce){.review-track{transition:none}}

.source-content{--ink:#10231d;--green:#0b5d47;--line:#dce5df;--muted:#66766f;color:var(--ink);background:#f8faf8}.content-width{max-width:1240px;width:calc(100% - 10vw);margin:auto}.content-section{padding:90px 0;scroll-margin-top:30px}.source-navigation{display:flex;flex-wrap:wrap;justify-content:center;gap:14px 25px;padding:28px 0;border-bottom:1px solid var(--line)}.source-navigation a{font-size:12px;text-decoration:none;color:var(--green)}.kicker{font-size:12px;color:var(--green);font-weight:700}.content-section h2{font-size:38px;line-height:1.5;margin:15px 0 25px;font-weight:800}.content-section p{font-size:13px;line-height:2.2;color:var(--muted)}.lead{font-size:18px!important;max-width:410px}.about-layout,.booking-layout{display:grid;grid-template-columns:.85fr 1.15fr;gap:80px}.office-note{border-right:3px solid #a7cf67;padding-right:15px}.text-link{color:var(--green);font-size:12px;font-weight:700;text-decoration:none}.booking-section{background:#edf4ef}.booking-layout{grid-template-columns:.8fr 1.2fr}.phone{display:block;font-size:23px;font-weight:700;text-decoration:none;color:var(--green);margin:10px 0}.booking-layout small{color:var(--muted);font-size:11px}.reservation-form{display:grid;grid-template-columns:1fr 1fr;gap:18px}.reservation-form label{font-size:11px;font-weight:600}.reservation-form input,.reservation-form textarea,.reservation-form select{font:12px Estedad,Tahoma,sans-serif;color:var(--ink);display:block;width:100%;min-width:0;margin-top:8px;padding:13px 12px;border:1px solid #cedbd3;border-radius:8px;background:#fff;min-height:46px}.reservation-form input:focus,.reservation-form textarea:focus,.reservation-form select:focus{outline:2px solid #0b5d47;outline-offset:2px}.reservation-form textarea{resize:vertical}.full{grid-column:1/-1}.reservation-form .agreement{display:flex;align-items:flex-start;gap:10px;line-height:2}.agreement input{width:18px;min-height:18px;flex:0 0 18px}.agreement a{color:var(--green)}.action-button{font:700 12px Estedad,Tahoma,sans-serif;display:inline-flex;justify-content:center;align-items:center;padding:15px 24px;min-height:50px;border:0;border-radius:8px;background:var(--green);color:#fff;text-decoration:none;cursor:pointer}.small-note{font-size:10px!important;margin-top:12px}.error{color:#a62929!important}.request-result{padding:20px;border:1px solid #b8d7c4;border-radius:8px;background:#fff}.request-result strong{font-size:14px}.section-lead{max-width:700px;margin-bottom:30px}.vehicle-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.vehicle-item{padding:24px;border:1px solid var(--line);border-radius:8px;background:white;display:flex;flex-direction:column;align-items:flex-start}.vehicle-index{font-size:14px;color:#9aafa1}.vehicle-item h3{font-size:15px;line-height:2;margin:16px 0;flex:1}.vehicle-item a{font-size:11px;color:var(--green);text-decoration:none}.insurance-note{padding:25px 0;margin-top:28px;border-top:1px solid var(--line)}.insurance-note h3{font-size:18px}.reasons-section{background:#10231d;color:#fff}.reasons-section .kicker{color:#d9f99d}.reason-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:35px}.reason-grid article{border-top:1px solid #ffffff30;padding-top:15px}.reason-grid h3{font-size:18px}.reason-grid p{color:#b9c9c2}.tariff-grid{display:grid;grid-template-columns:1fr 1fr;gap:22px}.tariff{border:1px solid var(--line);border-radius:8px;overflow:hidden;background:#fff}.tariff header{padding:25px;background:var(--green);color:white}.tariff:nth-child(2) header{background:#d9f99d;color:#233f16}.tariff header span{font-size:11px}.tariff h3{font-size:25px;margin:10px 0 0}.tariff dl{padding:0 24px}.tariff dl>div{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:14px 0;border-bottom:1px solid var(--line);font-size:11px}.tariff dt{max-width:50%;color:var(--muted)}.tariff dd{margin:0;text-align:left;line-height:1.9}.tariff>.text-link{display:inline-block;margin:8px 24px 25px}.stories-section{background:#f0f5f1}.story-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:35px}blockquote{margin:0}blockquote>span{font:65px Georgia;color:var(--green);display:block;height:60px}blockquote footer{font-size:12px;font-weight:700}.stats-title{font-size:18px;margin-top:60px}.source-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;padding:30px 0;border-block:1px solid var(--line)}.source-stats strong,.source-stats span{display:block}.source-stats strong{font-size:35px;font-weight:800}.source-stats span{font-size:11px;color:var(--muted);margin-top:8px}.cooperation-section{background:#e7f2d9}.cooperation-layout{display:flex;justify-content:space-between;align-items:center;gap:50px}.cooperation-layout>div{max-width:720px}.cooperation-layout .action-button{flex-shrink:0}.post-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:35px 24px}.post-grid article a{text-decoration:none;color:var(--ink)}.post-photo{position:relative;aspect-ratio:1.8;overflow:hidden;border-radius:8px}.post-photo img{width:100%;height:100%;object-fit:cover;transition:transform .3s}.post-grid a:hover img{transform:scale(1.035)}.post-photo span{position:absolute;bottom:12px;right:12px;background:#fff;color:var(--green);padding:5px 10px;border-radius:4px;font-size:10px}.post-grid small{display:block;font-size:10px;color:var(--muted);margin-top:18px}.post-grid h3{font-size:15px;line-height:2;margin:12px 0}.information-section{background:#edf3ef}.information-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:50px}.information-grid h3{font-size:17px;margin:0 0 20px}.information-grid h3:not(:first-child){margin-top:30px}.information-grid a{display:block;text-decoration:none;color:var(--muted);font-size:12px;margin:14px 0;overflow-wrap:anywhere}.source-content a:focus-visible,.source-content button:focus-visible{outline:2px solid var(--green);outline-offset:5px}.source-content a:hover{color:#168467}.action-button:hover{background:#084b3a;color:#fff}@media(max-width:980px){.about-layout,.booking-layout{gap:35px;grid-template-columns:1fr}.vehicle-grid,.reason-grid,.post-grid{grid-template-columns:1fr 1fr}.cooperation-layout{align-items:flex-start;flex-direction:column}.content-section h2{font-size:32px}}@media(max-width:640px){.content-width{width:calc(100% - 36px)}.content-section{padding:60px 0}.content-section h2{font-size:29px}.source-navigation{justify-content:flex-start;gap:18px;font-size:11px}.vehicle-grid,.reason-grid,.story-grid,.tariff-grid,.post-grid,.information-grid{grid-template-columns:1fr}.source-stats{grid-template-columns:1fr 1fr;gap:30px}.source-stats strong{font-size:29px}.reservation-form{gap:14px}.reservation-form label{font-size:10px}.vehicle-item{padding:20px}.post-grid h3{font-size:16px}.tariff dt{max-width:48%}.tariff dl{padding:0 18px}}@media(prefers-reduced-motion:reduce){.post-photo img{transition:none}}
</style>
