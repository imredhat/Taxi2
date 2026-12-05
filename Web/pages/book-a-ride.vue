<template>
  <main class="booking-page" dir="rtl">
    <a class="skip-link" :href="cms.attrs['field-001']['href']">{{ cms.copy["a-001"] }}</a>
    <SiteHeader @login="navigateTo('/?login=1')" />
    <section v-if="cms.visibility['top']" id="top" class="booking-hero">
      <img :src="cms.attrs['field-002']['src']" :alt="cms.attrs['field-003']['alt']" width="1915" height="821" fetchpriority="high">
      <div class="hero-shade" aria-hidden="true"></div>
      <div class="shell hero-grid">
        <div class="hero-copy">
          <nav class="breadcrumb" :aria-label="cms.attrs['field-004']['aria-label']"><NuxtLink :to="cms.attrs['field-005']['to']">{{ cms.copy["NuxtLink-002"] }}</NuxtLink><span aria-hidden="true">{{ cms.copy["span-003"] }}</span><span>{{ cms.copy["span-004"] }}</span></nav>
          <span class="eyebrow">{{ cms.copy["span-005"] }}</span>
          <h1>{{ cms.copy["h1-006"] }}<br>{{ cms.copy["h1-007"] }}<em>{{ cms.copy["em-008"] }}</em></h1>
          <p>{{ cms.copy["p-009"] }}</p>
          <a class="hero-button" :href="cms.attrs['field-006']['href']">{{ cms.copy["a-010"] }}<span aria-hidden="true">{{ cms.copy["span-011"] }}</span></a>
        </div>
        <div class="travel-ticket" :aria-label="cms.attrs['field-007']['aria-label']">
          <div class="ticket-heading"><span>{{ cms.copy["span-012"] }}</span><span dir="ltr">{{ cms.copy["span-013"] }}</span></div>
          <div class="ticket-route"><div><small>{{ cms.copy["small-014"] }}</small><strong>{{ cms.copy["strong-015"] }}</strong></div><span class="route-dash" aria-hidden="true">{{ cms.copy["span-016"] }}</span><div><small>{{ cms.copy["small-017"] }}</small><strong>{{ cms.copy["strong-018"] }}</strong></div></div>
          <div class="ticket-bottom"><span>{{ cms.copy["span-019"] }}</span><span>{{ cms.copy["span-020"] }}</span></div>
        </div>
      </div>
      <div class="hero-caption shell"><span>{{ cms.copy["span-021"] }}</span><span>{{ cms.copy["span-022"] }}</span></div>
    </section>

    <section v-if="cms.visibility['trip-start']" id="trip-start" class="shell request-section">
      <aside class="travel-guide">
        <span class="eyebrow">{{ cms.copy["span-023"] }}</span><h2>{{ cms.copy["h2-024"] }}<br>{{ cms.copy["h2-025"] }}</h2>
        <p>{{ cms.copy["p-026"] }}</p>
        <ol class="guide-steps"><li><strong>{{ cms.copy["strong-027"] }}</strong><span>{{ cms.copy["span-028"] }}</span></li><li><strong>{{ cms.copy["strong-029"] }}</strong><span>{{ cms.copy["span-030"] }}</span></li><li><strong>{{ cms.copy["strong-031"] }}</strong><span>{{ cms.copy["span-032"] }}</span></li></ol>
        <div class="help-card"><span>{{ cms.copy["span-033"] }}</span><a :href="cms.attrs['field-008']['href']" dir="ltr">{{ cms.copy["a-034"] }}</a><small>{{ cms.copy["small-035"] }}</small></div>
        <NuxtLink class="guide-link" :to="cms.attrs['field-009']['to']">{{ cms.copy["NuxtLink-036"] }}</NuxtLink>
        <NuxtLink class="guide-link" :to="cms.attrs['field-010']['to']">{{ cms.copy["NuxtLink-037"] }}</NuxtLink>
      </aside>
      <BookingDialog inline />
    </section>

    <section class="preparation-section"><div class="shell preparation-grid"><div><span class="eyebrow">{{ cms.copy["span-038"] }}</span><h2>{{ cms.copy["h2-039"] }}</h2><p>{{ cms.copy["p-040"] }}</p></div><dl><div><dt>{{ cms.copy["dt-041"] }}</dt><dd>{{ cms.copy["dd-042"] }}</dd></div><div><dt>{{ cms.copy["dt-043"] }}</dt><dd>{{ cms.copy["dd-044"] }}</dd></div><div><dt>{{ cms.copy["dt-045"] }}</dt><dd>{{ cms.copy["dd-046"] }}</dd></div></dl></div></section>

    <section class="booking-contact"><div class="shell contact-inner"><div><span class="eyebrow">{{ cms.copy["span-047"] }}</span><h2>{{ cms.copy["h2-048"] }}</h2><p>{{ cms.copy["p-049"] }}</p></div><div class="phone-links"><a :href="cms.attrs['field-011']['href']" dir="ltr">{{ cms.copy["a-050"] }}</a><a :href="cms.attrs['field-012']['href']" dir="ltr">{{ cms.copy["a-051"] }}</a><NuxtLink :to="cms.attrs['field-013']['to']">{{ cms.copy["NuxtLink-052"] }}</NuxtLink></div></div></section>
    <HomepageFooter @login="navigateTo('/?login=1')" />
  </main>
</template>

<script setup>
const cms = await useCmsDocument('booking')

import SiteHeader from '~/components/SiteHeader.vue'
import BookingDialog from '~/components/BookingDialog.vue'
import HomepageFooter from '~/components/HomepageFooter.vue'
useCmsSeo(cms, 'booking')
</script>

<style scoped>
@font-face{font-family:Estedad;src:url('/assets/fonts/estedad/Estedad-FD[KSHD,wght].woff2') format('woff2');font-weight:100 900;font-display:swap}
:global(body.pooyesh-booking){margin:0;font-family:Estedad,Tahoma,sans-serif;background:#f8faf8;color:#10231d}
.booking-page{--green:#0b5d47;--ink:#10231d;--muted:#66766f;--line:#dce5df;line-height:1.9;overflow-x:clip}.booking-page *{box-sizing:border-box}.booking-page a{text-decoration:none}.booking-page :focus-visible{outline:2px solid #168467;outline-offset:5px}.shell{width:calc(100% - 10vw);max-width:1240px;margin:auto}.skip-link{position:fixed;top:-100px;right:20px;z-index:100;background:white;padding:12px;color:var(--green)}.skip-link:focus{top:15px}
.booking-hero{position:relative;isolation:isolate;color:#fff;background:#10231d}.booking-hero>img,.hero-shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1}.hero-shade{background:linear-gradient(270deg,#10231df2,#10231da0 55%,#10231d35)}.hero-grid{display:grid;grid-template-columns:1.3fr 1fr;gap:90px;align-items:center;padding-top:155px;padding-bottom:65px}.breadcrumb{display:flex;gap:15px;font-size:11px;color:#cfdfd4;margin-bottom:36px}.breadcrumb a{color:inherit}.eyebrow{font-size:11px;font-weight:700;color:var(--green)}.hero-copy .eyebrow{color:#d9f99d}.hero-copy h1{font-size:clamp(35px,3.4vw,53px);line-height:1.65;margin:18px 0}.hero-copy em{font-style:normal;color:#d9f99d}.hero-copy p{font-size:14px;color:#d5e3da;max-width:510px;line-height:2.2}.hero-button{display:inline-flex;align-items:center;gap:40px;background:#d9f99d;color:#173d2b;padding:15px 22px;border-radius:10px;font-size:13px;font-weight:700;margin-top:18px;min-height:54px}.hero-button span{font-size:22px}
.travel-ticket{border:1px solid #ffffff70;border-radius:20px;background:#ffffffed;box-shadow:0 24px 60px #0003;color:#10231d;transform:rotate(-3deg);margin-top:85px;overflow:hidden}.ticket-heading{padding:20px 24px;display:flex;justify-content:space-between;gap:10px;font-size:12px;font-weight:700;border-bottom:1px dashed #b6c9bc}.ticket-heading span:last-child{font:9px Arial,sans-serif;letter-spacing:1px;color:#66766f}.ticket-route{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:35px 24px}.ticket-route small{display:block;font-size:11px;color:#66766f;margin-bottom:8px}.ticket-route strong{font-size:18px;white-space:nowrap}.route-dash{font-size:16px;white-space:nowrap;color:#739481;direction:ltr}.ticket-bottom{display:flex;justify-content:space-between;padding:18px 24px;background:#e9f2eb;color:#0b5d47;font-size:10px;gap:12px}.hero-caption{display:flex;justify-content:space-between;font-size:10px;color:#ccdbd1;padding:20px 0;border-top:1px solid #ffffff30}
.request-section{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.6fr);gap:65px;padding-top:85px;padding-bottom:85px;align-items:start;scroll-margin-top:25px}.travel-guide{position:sticky;top:30px}.travel-guide h2{font-size:30px;line-height:1.8;margin:12px 0 20px}.travel-guide>p,.preparation-grid p{font-size:13px;color:var(--muted);line-height:2.2}.guide-steps{padding:0;list-style:none;counter-reset:step;margin:30px 0}.guide-steps li{position:relative;padding:0 45px 25px 0;counter-increment:step}.guide-steps li:before{content:counter(step,persian);position:absolute;right:0;top:0;width:29px;height:29px;display:grid;place-items:center;background:#e5efe7;color:#0b5d47;border-radius:50%;font-size:12px}.guide-steps li:not(:last-child):after{content:'';position:absolute;right:14px;top:32px;height:calc(100% - 35px);border-right:1px solid #cad9ce}.guide-steps strong{display:block;font-size:13px}.guide-steps span{font-size:11px;color:var(--muted)}.help-card{border:1px solid #d7e4db;padding:22px;border-radius:14px;margin-bottom:20px;background:#edf4ef;display:flex;flex-direction:column;align-items:flex-start;gap:10px}.help-card>span{font-size:11px}.help-card a{font:700 25px Arial,sans-serif;color:var(--green);unicode-bidi:isolate}.help-card small{font-size:10px;color:var(--muted)}.guide-link{display:block;font-size:11px;font-weight:600;color:var(--green);padding:10px 0}
.preparation-section{background:#eaf1ec;padding:65px 0}.preparation-grid{display:grid;grid-template-columns:1fr 1.3fr;gap:100px}.preparation-grid h2{font-size:30px;margin:12px 0}.preparation-grid dl{margin:0}.preparation-grid dl>div{border-bottom:1px solid #ccdacf;padding:18px 0}.preparation-grid dl>div:first-child{padding-top:0}.preparation-grid dt{font-size:14px;font-weight:700}.preparation-grid dd{margin:8px 0 0;font-size:12px;line-height:2.1;color:#617469}.booking-contact{padding:60px 0;background:#111513;color:#fff}.contact-inner{display:flex;justify-content:space-between;align-items:center;gap:30px}.booking-contact .eyebrow{color:#d9f99d}.booking-contact h2{font-size:29px;margin:12px 0}.booking-contact p{font-size:12px;color:#b8c9be}.phone-links{display:flex;flex-direction:column;gap:12px}.phone-links>a{color:#fff;font:600 25px Arial,sans-serif;unicode-bidi:isolate}.phone-links>a:last-child{font:11px Estedad,Tahoma,sans-serif;color:#d9f99d}
@media(max-width:1050px){.hero-grid{gap:35px}.request-section{gap:30px;grid-template-columns:minmax(0,.65fr) minmax(0,1.35fr)}.travel-ticket{transform:none}.ticket-route{padding:28px 18px}.ticket-route strong{font-size:15px}.route-dash{font-size:12px}.preparation-grid{gap:40px}}
@media(max-width:760px){.shell{width:calc(100% - 36px)}.hero-grid{grid-template-columns:1fr;padding-top:125px;padding-bottom:35px;gap:25px}.breadcrumb{margin-bottom:24px}.hero-copy h1{font-size:37px}.hero-copy p{font-size:13px}.travel-ticket{margin:0;max-width:460px;width:100%}.ticket-route strong{font-size:17px}.ticket-route{padding:24px}.request-section{grid-template-columns:1fr;padding-top:45px;padding-bottom:45px;gap:30px}.travel-guide{position:static}.travel-guide h2{font-size:27px}.travel-guide h2 br{display:none}.guide-steps{display:none}.help-card{display:none}.guide-link{display:inline-block;margin-left:16px}.preparation-grid{grid-template-columns:1fr;gap:20px}.preparation-section{padding:45px 0}.contact-inner{flex-direction:column;align-items:flex-start}.booking-contact h2{font-size:25px}.hero-caption{font-size:9px;gap:16px}}
@media(prefers-reduced-motion:no-preference){.hero-button{transition:background .2s}.hero-button:hover{background:#c8ef88}}
</style>

