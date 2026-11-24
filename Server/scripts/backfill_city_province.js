#!/usr/bin/env node
/**
 * Backfill script to populate city and province fields for rides and ride_requests
 * Extracts city/province from existing pickup_address and dropoff_address fields
 *
 * Usage: node backfill_city_province.js [--dry-run] [--batch-size=100]
 */

require('dotenv').config();
const pool = require('../app/models/db');

// Iranian cities and provinces mapping
const CITY_PROVINCE_MAP = {
  // Tehran Province
  'تهران': { city: 'تهران', province: 'تهران' },
  'شمیران': { city: 'شمیران', province: 'تهران' },
  'ری': { city: 'ری', province: 'تهران' },
  'اسلام‌شهر': { city: 'اسلام‌شهر', province: 'تهران' },
  'ورامین': { city: 'ورامین', province: 'تهران' },
  'دماوند': { city: 'دماوند', province: 'تهران' },
  'فشم': { city: 'فشم', province: 'تهران' },
  'پاکدشت': { city: 'پاکدشت', province: 'تهران' },
  'پردیس': { city: 'پردیس', province: 'تهران' },
  'بومهن': { city: 'بومهن', province: 'تهران' },
  'جنت‌آباد': { city: 'جنت‌آباد', province: 'تهران' },
  'رباط‌کریم': { city: 'رباط‌کریم', province: 'تهران' },
  'شهریار': { city: 'شهریار', province: 'تهران' },
  'ملارد': { city: 'ملارد', province: 'تهران' },
  'قدس': { city: 'قدس', province: 'تهران' },

  // Alborz Province
  'کرج': { city: 'کرج', province: 'البرز' },
  'نظرآباد': { city: 'نظرآباد', province: 'البرز' },
  'طالقان': { city: 'طالقان', province: 'البرز' },
  'اسارا': { city: 'اسارا', province: 'البرز' },
  'اشتهارد': { city: 'اشتهارد', province: 'البرز' },
  'چهارباغ': { city: 'چهارباغ', province: 'البرز' },
  'محمدشهر': { city: 'محمدشهر', province: 'البرز' },
  'مهدی‌شهر': { city: 'مهدی‌شهر', province: 'البرز' },

  // Isfahan Province
  'اصفهان': { city: 'اصفهان', province: 'اصفهان' },
  'کاشان': { city: 'کاشان', province: 'اصفهان' },
  'نجف‌آباد': { city: 'نجف‌آباد', province: 'اصفهان' },
  'خمینی‌شهر': { city: 'خمینی‌شهر', province: 'اصفهان' },
  'شهربابک': { city: 'شهربابک', province: 'اصفهان' },
  'فولادشهر': { city: 'فولادشهر', province: 'اصفهان' },
  'زاینده‌رود': { city: 'زاینده‌رود', province: 'اصفهان' },
  'دولت‌آباد': { city: 'دولت‌آباد', province: 'اصفهان' },
  'بهارستان': { city: 'بهارستان', province: 'اصفهان' },
  'نطنز': { city: 'نطنز', province: 'اصفهان' },
  'آران و بیدگل': { city: 'آران و بیدگل', province: 'اصفهان' },
  'جرقویه': { city: 'جرقویه', province: 'اصفهان' },
  'دهاقان': { city: 'دهاقان', province: 'اصفهان' },
  'رضوانشهر': { city: 'رضوانشهر', province: 'اصفهان' },
  'سگزآباد': { city: 'سگزآباد', province: 'اصفهان' },
  'شهرضا': { city: 'شهرضا', province: 'اصفهان' },
  'فریدن': { city: 'فریدن', province: 'اصفهان' },
  'فریدون‌شهر': { city: 'فریدون‌شهر', province: 'اصفهان' },
  'فلاورجان': { city: 'فلاورجان', province: 'اصفهان' },
  'کاشان': { city: 'کاشان', province: 'اصفهان' },
  'گلپایگان': { city: 'گلپایگان', province: 'اصفهان' },
  'لنجان': { city: 'لنجان', province: 'اصفهان' },
  'مبارکه': { city: 'مبارکه', province: 'اصفهان' },
  'نایین': { city: 'نایین', province: 'اصفهان' },
  'ورزنه': { city: 'ورزنه', province: 'اصفهان' },

  // Razavi Khorasan Province
  'مشهد': { city: 'مشهد', province: 'خراسان رضوی' },
  'نیشابور': { city: 'نیشابور', province: 'خراسان رضوی' },
  'سبزوار': { city: 'سبزوار', province: 'خراسان رضوی' },
  'تربت حیدریه': { city: 'تربت حیدریه', province: 'خراسان رضوی' },
  'تربت جام': { city: 'تربت جام', province: 'خراسان رضوی' },
  'قوچان': { city: 'قوچان', province: 'خراسان رضوی' },
  'گناباد': { city: 'گناباد', province: 'خراسان رضوی' },
  'کاشمر': { city: 'کاشمر', province: 'خراسان رضوی' },
  'خواف': { city: 'خواف', province: 'خراسان رضوی' },
  'درگز': { city: 'درگز', province: 'خراسان رضوی' },
  'سرخس': { city: 'سرخس', province: 'خراسان رضوی' },
  'فریمان': { city: 'فریمان', province: 'خراسان رضوی' },
  'چناران': { city: 'چناران', province: 'خراسان رضوی' },
  'بردسکن': { city: 'بردسکن', province: 'خراسان رضوی' },
  'رشتخوار': { city: 'رشتخوار', province: 'خراسان رضوی' },
  'جغتای': { city: 'جغتای', province: 'خراسان رضوی' },
  'خلیل‌آباد': { city: 'خلیل‌آباد', province: 'خراسان رضوی' },
  'خواف': { city: 'خواف', province: 'خراسان رضوی' },
  'خوشاب': { city: 'خوشاب', province: 'خراسان رضوی' },
  'خلیل‌آباد': { city: 'خلیل‌آباد', province: 'خراسان رضوی' },
  'داوودآباد': { city: 'داوودآباد', province: 'خراسان رضوی' },
  'زبرخان': { city: 'زبرخان', province: 'خراسان رضوی' },
  'سبزوار': { city: 'سبزوار', province: 'خراسان رضوی' },
  'سرخس': { city: 'سرخس', province: 'خراسان رضوی' },
  'صلطانی': { city: 'صلطانی', province: 'خراسان رضوی' },
  'طرقبه': { city: 'طرقبه', province: 'خراسان رضوی' },
  'فیروزه': { city: 'فیروزه', province: 'خراسان رضوی' },
  'قوچان': { city: 'قوچان', province: 'خراسان رضوی' },
  'کاشمر': { city: 'کاشمر', province: 'خراسان رضوی' },
  'کلات': { city: 'کلات', province: 'خراسان رضوی' },
  'گناباد': { city: 'گناباد', province: 'خراسان رضوی' },
  'مشهد': { city: 'مشهد', province: 'خراسان رضوی' },
  'مه‌ولات': { city: 'مه‌ولات', province: 'خراسان رضوی' },
  'نیشابور': { city: 'نیشابور', province: 'خراسان رضوی' },

  // Fars Province
  'شیراز': { city: 'شیراز', province: 'فارس' },
  'مرودشت': { city: 'مرودشت', province: 'فارس' },
  'جهرم': { city: 'جهرم', province: 'فارس' },
  'لار': { city: 'لار', province: 'فارس' },
  'استهبان': { city: 'استهبان', province: 'فارس' },
  'آباده': { city: 'آباده', province: 'فارس' },
  'اقلید': { city: 'اقلید', province: 'فارس' },
  'بوانات': { city: 'بوانات', province: 'فارس' },
  'پاسارگاد': { city: 'پاسارگاد', province: 'فارس' },
  'خرم‌بید': { city: 'خرم‌بید', province: 'فارس' },
  'داراب': { city: 'داراب', province: 'فارس' },
  'زرین‌دشت': { city: 'زرین‌دشت', province: 'فارس' },
  'سپیدان': { city: 'سپیدان', province: 'فارس' },
  'سروستان': { city: 'سروستان', province: 'فارس' },
  'فراشبند': { city: 'فراشبند', province: 'فارس' },
  'فیروزآباد': { city: 'فیروزآباد', province: 'فارس' },
  'قیر و کارزین': { city: 'قیر و کارزین', province: 'فارس' },
  'کازرون': { city: 'کازرون', province: 'فارس' },
  'لارستان': { city: 'لارستان', province: 'فارس' },
  'لامرد': { city: 'لامرد', province: 'فارس' },
  'مربد': { city: 'مربد', province: 'فارس' },
  'ممسنی': { city: 'ممسنی', province: 'فارس' },
  'مهر': { city: 'مهر', province: 'فارس' },
  'نی‌ریز': { city: 'نی‌ریز', province: 'فارس' },

  // Khuzestan Province
  'اهواز': { city: 'اهواز', province: 'خوزستان' },
  'دزفول': { city: 'دزفول', province: 'خوزستان' },
  'شوشتر': { city: 'شوشتر', province: 'خوزستان' },
  'آبادان': { city: 'آبادان', province: 'خوزستان' },
  'خرمشهر': { city: 'خرمشهر', province: 'خوزستان' },
  'مسجدسلیمان': { city: 'مسجدسلیمان', province: 'خوزستان' },
  'بهبهان': { city: 'بهبهان', province: 'خوزستان' },
  'شوش': { city: 'شوش', province: 'خوزستان' },
  'امیدیه': { city: 'امیدیه', province: 'خوزستان' },
  'ایذه': { city: 'ایذه', province: 'خوزستان' },
  'بندر امام خمینی': { city: 'بندر امام خمینی', province: 'خوزستان' },
  'بندر ماهشهر': { city: 'بندر ماهشهر', province: 'خوزستان' },
  'هندیجان': { city: 'هندیجان', province: 'خوزستان' },
  'رامشیر': { city: 'رامشیر', province: 'خوزستان' },
  'رامهرمز': { city: 'رامهرمز', province: 'خوزستان' },
  'شادگان': { city: 'شادگان', province: 'خوزستان' },
  'گتوند': { city: 'گتوند', province: 'خوزستان' },
  'لالی': { city: 'لالی', province: 'خوزستان' },
  'مسجدسلیمان': { city: 'مسجدسلیمان', province: 'خوزستان' },
  'هفتکل': { city: 'هفتکل', province: 'خوزستان' },
  'هویزه': { city: 'هویزه', province: 'خوزستان' },

  // East Azerbaijan Province
  'تبریز': { city: 'تبریز', province: 'آذربایجان شرقی' },
  'مراغه': { city: 'مراغه', province: 'آذربایجان شرقی' },
  'مرند': { city: 'مرند', province: 'آذربایجان شرقی' },
  'اهر': { city: 'اهر', province: 'آذربایجان شرقی' },
  'بستان‌آباد': { city: 'بستان‌آباد', province: 'آذربایجان شرقی' },
  'بناب': { city: 'بناب', province: 'آذربایجان شرقی' },
  'جلفا': { city: 'جلفا', province: 'آذربایجان شرقی' },
  'سراب': { city: 'سراب', province: 'آذربایجان شرقی' },
  'شبستر': { city: 'شبستر', province: 'آذربایجان شرقی' },
  'عجب‌شیر': { city: 'عجب‌شیر', province: 'آذربایجان شرقی' },
  'کلیبر': { city: 'کلیبر', province: 'آذربایجان شرقی' },
  'ملکان': { city: 'ملکان', province: 'آذربایجان شرقی' },
  'ميانه': { city: 'میانه', province: 'آذربایجان شرقی' },
  'ورزقان': { city: 'ورزقان', province: 'آذربایجان شرقی' },
  'هشترود': { city: 'هشترود', province: 'آذربایجان شرقی' },
  'هرिस': { city: 'هرس', province: 'آذربایجان شرقی' },

  // West Azerbaijan Province
  'ارومیه': { city: 'ارومیه', province: 'آذربایجان غربی' },
  'بوکان': { city: 'بوکان', province: 'آذربایجان غربی' },
  'پیرانشهر': { city: 'پیرانشهر', province: 'آذربایجان غربی' },
  'تکاب': { city: 'تکاب', province: 'آذربایجان غربی' },
  'چالدران': { city: 'چالدران', province: 'آذربایجان غربی' },
  'خوی': { city: 'خوی', province: 'آذربایجان غربی' },
  'سردشت': { city: 'سردشت', province: 'آذربایجان غربی' },
  'سلماس': { city: 'سلماس', province: 'آذربایجان غربی' },
  'شوط': { city: 'شوط', province: 'آذربایجان غربی' },
  'شاهین‌دژ': { city: 'شاهین‌دژ', province: 'آذربایجان غربی' },
  'ماکو': { city: 'ماکو', province: 'آذربایجان غربی' },
  'محمودآباد': { city: 'محمودآباد', province: 'آذربایجان غربی' },
  'میاندوآب': { city: 'میاندوآب', province: 'آذربایجان غربی' },
  'نقده': { city: 'نقده', province: 'آذربایجان غربی' },

  // Kerman Province
  'کرمان': { city: 'کرمان', province: 'کرمان' },
  'سیرجان': { city: 'سیرجان', province: 'کرمان' },
  'رفسنجان': { city: 'رفسنجان', province: 'کرمان' },
  'بم': { city: 'بم', province: 'کرمان' },
  'جیرفت': { city: 'جیرفت', province: 'کرمان' },
  'زرند': { city: 'زرند', province: 'کرمان' },
  'شهربابک': { city: 'شهربابک', province: 'کرمان' },
  'انار': { city: 'انار', province: 'کرمان' },
  'بافت': { city: 'بافت', province: 'کرمان' },
  'بردسیر': { city: 'بردسیر', province: 'کرمان' },
  'رابر': { city: 'رابر', province: 'کرمان' },
  'ریحان': { city: 'ریحان', province: 'کرمان' },
  'رودبار': { city: 'رودبار', province: 'کرمان' },
  'راور': { city: 'راور', province: 'کرمان' },
  'زرنگان': { city: 'زرنگان', province: 'کرمان' },
  'سیرجان': { city: 'سیرجان', province: 'کرمان' },
  'شفیعی': { city: 'شفیعی', province: 'کرمان' },
  'عنبرآباد': { city: 'عنبرآباد', province: 'کرمان' },
  'فهرج': { city: 'فهرج', province: 'کرمان' },
  'قلعه‌گنج': { city: 'قلعه‌گنج', province: 'کرمان' },
  'کرمان': { city: 'کرمان', province: 'کرمان' },
  'کوهبنان': { city: 'کوهبنان', province: 'کرمان' },
  'گله‌دری': { city: 'گله‌دری', province: 'کرمان' },
  'ماهان': { city: 'ماهان', province: 'کرمان' },
  'منوجان': { city: 'منوجان', province: 'کرمان' },
  'نرماشیر': { city: 'نرماشیر', province: 'کرمان' },

  // Mazandaran Province
  'ساری': { city: 'ساری', province: 'مازندران' },
  'بابل': { city: 'بابل', province: 'مازندران' },
  'آمل': { city: 'آمل', province: 'مازندران' },
  'بابلسر': { city: 'بابلسر', province: 'مازندران' },
  'بهشهر': { city: 'بهشهر', province: 'مازندران' },
  'تنکابن': { city: 'تنکابن', province: 'مازندران' },
  'چالوس': { city: 'چالوس', province: 'مازندران' },
  'رامسر': { city: 'رامسر', province: 'مازندران' },
  'ساری': { city: 'ساری', province: 'مازندران' },
  'سوادکوه': { city: 'سوادکوه', province: 'مازندران' },
  'قائم‌شهر': { city: 'قائم‌شهر', province: 'مازندران' },
  'کلاردشت': { city: 'کلاردشت', province: 'مازندران' },
  'محمودآباد': { city: 'محمودآباد', province: 'مازندران' },
  'نکا': { city: 'نکا', province: 'مازندران' },
  'نور': { city: 'نور', province: 'مازندران' },
  'نوشهر': { city: 'نوشهر', province: 'مازندران' },

  // Gilan Province
  'رشت': { city: 'رشت', province: 'گیلان' },
  'بندرانزلی': { city: 'بندرانزلی', province: 'گیلان' },
  'لاهیجان': { city: 'لاهیجان', province: 'گیلان' },
  'رودسر': { city: 'رودسر', province: 'گیلان' },
  'رودبار': { city: 'رودبار', province: 'گیلان' },
  'سنگر': { city: 'سنگر', province: 'گیلان' },
  'شفت': { city: 'شفت', province: 'گیلان' },
  'صومعه‌سرا': { city: 'صومعه‌سرا', province: 'گیلان' },
  'طوالش': { city: 'طوالش', province: 'گیلان' },
  'فومن': { city: 'فومن', province: 'گیلان' },
  'لنگرود': { city: 'لنگرود', province: 'گیلان' },
  'ماسال': { city: 'ماسال', province: 'گیلان' },
  'مانجیل': { city: 'مانجیل', province: 'گیلان' },

  // Golestan Province
  'گرگان': { city: 'گرگان', province: 'گلستان' },
  'گنبد کاووس': { city: 'گنبد کاووس', province: 'گلستان' },
  'علی‌آباد': { city: 'علی‌آباد', province: 'گلستان' },
  'کردکوی': { city: 'کردکوی', province: 'گلستان' },
  'کلاله': { city: 'کلاله', province: 'گلستان' },
  'مراوه‌تپه': { city: 'مراوه‌تپه', province: 'گلستان' },
  'مینودشت': { city: 'مینودشت', province: 'گلستان' },

  // Qom Province
  'قم': { city: 'قم', province: 'قم' },
  'سمنان': { city: 'سمنان', province: 'سمنان' },
  'شاهرود': { city: 'شاهرود', province: 'سمنان' },
  'دامغان': { city: 'دامغان', province: 'سمنان' },
  'گرمسار': { city: 'گرمسار', province: 'سمنان' },
  'مهدیشهر': { city: 'مهدیشهر', province: 'سمنان' },
  'میامی': { city: 'میامی', province: 'سمنان' },

  // Yazd Province
  'یزد': { city: 'یزد', province: 'یزد' },
  'اردکان': { city: 'اردکان', province: 'یزد' },
  'بافق': { city: 'بافق', province: 'یزد' },
  'تفت': { city: 'تفت', province: 'یزد' },
  'خاتون‌آباد': { city: 'خاتون‌آباد', province: 'یزد' },
  'صدوق': { city: 'صدوق', province: 'یزد' },
  'طبس': { city: 'طبس', province: 'یزد' },
  'مهریز': { city: 'مهریز', province: 'یزد' },
  'میداس': { city: 'میداس', province: 'یزد' },
  'نیر': { city: 'نیر', province: 'یزد' },
  'هرات': { city: 'هرات', province: 'یزد' },

  // Kermanshah Province
  'کرمانشاه': { city: 'کرمانشاه', province: 'کرمانشاه' },
  'اسلام‌آبادغرب': { city: 'اسلام‌آبادغرب', province: 'کرمانشاه' },
  'پاوه': { city: 'پاوه', province: 'کرمانشاه' },
  'جوانرود': { city: 'جوانرود', province: 'کرمانشاه' },
  'دالاهو': { city: 'دالاهو', province: 'کرمانشاه' },
  'روانسر': { city: 'روانسر', province: 'کرمانشاه' },
  'سرپل ذهاب': { city: 'سرپل ذهاب', province: 'کرمانشاه' },
  'سنقر': { city: 'سنقر', province: 'کرمانشاه' },
  'سنقر': { city: 'سنقر', province: 'کرمانشاه' },
  'قصرشیرین': { city: 'قصرشیرین', province: 'کرمانشاه' },
  'کرمانشاه': { city: 'کرمانشاه', province: 'کرمانشاه' },
  'کنگاور': { city: 'کنگاور', province: 'کرمانشاه' },
  'گیلانغرب': { city: 'گیلانغرب', province: 'کرمانشاه' },
  'هرسین': { city: 'هرسین', province: 'کرمانشاه' },

  // Hormozgan Province
  'بندرعباس': { city: 'بندرعباس', province: 'هرمزگان' },
  'قشم': { city: 'قشم', province: 'هرمزگان' },
  'بندر لنگه': { city: 'بندر لنگه', province: 'هرمزگان' },
  'میناب': { city: 'میناب', province: 'هرمزگان' },
  'جاسک': { city: 'جاسک', province: 'هرمزگان' },
  'حاجی‌آباد': { city: 'حاجی‌آباد', province: 'هرمزگان' },
  'رودان': { city: 'رودان', province: 'هرمزگان' },
  'سیرک': { city: 'سیرک', province: 'هرمزگان' },
  'парسیان': { city: 'پارسیان', province: 'هرمزگان' },
  'بستک': { city: 'بستک', province: 'هرمزگان' },
  'بندر لنگه': { city: 'بندر لنگه', province: 'هرمزگان' },
  'بندرعباس': { city: 'بندرعباس', province: 'هرمزگان' },
  'بشاگرد': { city: 'بشاگرد', province: 'هرمزگان' },
  'پارسیان': { city: 'پارسیان', province: 'هرمزگان' },
  'قشم': { city: 'قشم', province: 'هرمزگان' },
  'کنگ': { city: 'کنگ', province: 'هرمزگان' },
  'گازک': { city: 'گازک', province: 'هرمزگان' },
  'میناب': { city: 'میناب', province: 'هرمزگان' },

  // Lorestan Province
  'خرم‌آباد': { city: 'خرم‌آباد', province: 'لرستان' },
  'بروجرد': { city: 'بروجرد', province: 'لرستان' },
  'الیگودرز': { city: 'الیگودرز', province: 'لرستان' },
  'دورود': { city: 'دورود', province: 'لرستان' },
  'کوهدشت': { city: 'کوهدشت', province: 'لرستان' },
  'معمولان': { city: 'معمولان', province: 'لرستان' },
  'پلدختر': { city: 'پلدختر', province: 'لرستان' },
  'ازنا': { city: 'ازنا', province: 'لرستان' },
  'دلفان': { city: 'دلفان', province: 'لرستان' },
  'دورود': { city: 'دورود', province: 'لرستان' },
  'سلسله': { city: 'سلسله', province: 'لرستان' },
  'کوهدشت': { city: 'کوهدشت', province: 'لرستان' },

  // Markazi Province
  'اراک': { city: 'اراک', province: 'مرکزی' },
  'سروییه': { city: 'سروییه', province: 'مرکزی' },
  ' Tafresh': { city: 'تفرش', province: 'مرکزی' },
  'خمین': { city: 'خمین', province: 'مرکزی' },
  'دلیجان': { city: 'دلیجان', province: 'مرکزی' },
  'زرندیه': { city: 'زرندیه', province: 'مرکزی' },
  'ساوه': { city: 'ساوه', province: 'مرکزی' },
  'شازند': { city: 'شازند', province: 'مرکزی' },
  'کمیجان': { city: 'کمیجان', province: 'مرکزی' },
  'محلات': { city: 'محلات', province: 'مرکزی' },

  // Zanjan Province
  'زنجان': { city: 'زنجان', province: 'زنجان' },
  'ابهر': { city: 'ابهر', province: 'زنجان' },
  'خدابنده': { city: 'خدابنده', province: 'زنجان' },
  'خرمدره': { city: 'خرمدره', province: 'زنجان' },
  'مجین': { city: 'مجین', province: 'زنجان' },
  'سلطانیه': { city: 'سلطانیه', province: 'زنجان' },
  'طارم': { city: 'طارم', province: 'زنجان' },

  // Bushehr Province
  'بوشهر': { city: 'بوشهر', province: 'بوشهر' },
  'برازجان': { city: 'برازجان', province: 'بوشهر' },
  'دشتی': { city: 'دشتی', province: 'بوشهر' },
  'دیر': { city: 'دیر', province: 'بوشهر' },
  'کنگان': { city: 'کنگان', province: 'بوشهر' },
  'گناوه': { city: 'گناوه', province: 'بوشهر' },
  'جم': { city: 'جم', province: 'بوشهر' },
  'ریز': { city: 'ریز', province: 'بوشهر' },
  'طبریک': { city: 'طبریک', province: 'بوشهر' },
  'عسلویه': { city: 'عسلویه', province: 'بوشهر' },

  // Chaharmahal and Bakhtiari
  'شهرکرد': { city: 'شهرکرد', province: 'چهارمحال و بختیاری' },
  'بروجن': { city: 'بروجن', province: 'چهارمحال و بختیاری' },
  ' اردل': { city: 'اردل', province: 'چهارمحال و بختیاری' },
  'فارسان': { city: 'فارسان', province: 'چهارمحال و بختیاری' },
  'کوهرنگ': { city: 'کوهرنگ', province: 'چهارمحال و بختیاری' },
  'لردگان': { city: 'لردگان', province: 'چهارمحال و بختیاری' },

  // South Khorasan
  'بیرجند': { city: 'بیرجند', province: 'خراسان جنوبی' },
  'قائنات': { city: 'قائنات', province: 'خراسان جنوبی' },
  'نهبندان': { city: 'نهبندان', province: 'خراسان جنوبی' },
  'فردوس': { city: 'فردوس', province: 'خراسان جنوبی' },
  'درمیان': { city: 'درمیان', province: 'خراسان جنوبی' },
  'سرayan': { city: 'سرایان', province: 'خراسان جنوبی' },
  'سربیشه': { city: 'سربیشه', province: 'خراسان جنوبی' },
  'طبس': { city: 'طبس', province: 'خراسان جنوبی' },
  'زیرکوه': { city: 'زیرکوه', province: 'خراسان جنوبی' },

  // North Khorasan
  'بجنورد': { city: 'بجنورد', province: 'خراسان شمالی' },
  'شیروان': { city: 'شیروان', province: 'خراسان شمالی' },
  'اسفراین': { city: 'اسفراین', province: 'خراسان شمالی' },
  'فاروج': { city: 'فاروج', province: 'خراسان شمالی' },
  'جعفرآباد': { city: 'جعفرآباد', province: 'خراسان شمالی' },
  'راز و جرگلان': { city: 'راز و جرگلان', province: 'خراسان شمالی' },
  'مانه و سملقان': { city: 'مانه و سملقان', province: 'خراسان شمالی' },

  // Sistan and Baluchestan
  'زاهدان': { city: 'زاهدان', province: 'سیستان و بلوچستان' },
  'چابهار': { city: 'چابهار', province: 'سیستان و بلوچستان' },
  'زابل': { city: 'زابل', province: 'سیستان و بلوچستان' },
  'ایران‌شهر': { city: 'ایران‌شهر', province: 'سیستان و بلوچستان' },
  'خاش': { city: 'خاش', province: 'سیستان و بلوچستان' },
  'سراوان': { city: 'سراوان', province: 'سیستان و بلوچستان' },
  'سرباز': { city: 'سرباز', province: 'سیستان و بلوچستان' },
  'نیک‌شهر': { city: 'نیک‌شهر', province: 'سیستان و بلوچستان' },
  'کنارک': { city: 'کنارک', province: 'سیستان و بلوچستان' },
  'میرجاوه': { city: 'میرجاوه', province: 'سیستان و بلوچستان' },

  // Kohgiluyeh and Boyer-Ahmad
  'یاسوج': { city: 'یاسوج', province: 'کهگیلویه و بویراحمد' },
  'دوگنبدان': { city: 'دوگنبدان', province: 'کهگیلویه و بویراحمد' },
  'دهدشت': { city: 'دهدشت', province: 'کهگیلویه و بویراحمد' },
  'سوگند': { city: 'سوگند', province: 'کهگیلویه و بویراحمد' },
  'چرام': { city: 'چرام', province: 'کهگیلویه و بویراحمد' },
  'باشت': { city: 'باشت', province: 'کهگیلویه و بویراحمد' },
  'گچساران': { city: 'گچساران', province: 'کهگیلویه و بویراحمد' },
  'لیکک': { city: 'لیکک', province: 'کهگیلویه و بویراحمد' },
  'مارون': { city: 'مارون', province: 'کهگیلویه و بویراحمد' },

  // Kurdistan
  'سنندج': { city: 'سنندج', province: 'کردستان' },
  'بانه': { city: 'بانه', province: 'کردستان' },
  'بیجار': { city: 'بیجار', province: 'کردستان' },
  'دیواندره': { city: 'دیواندره', province: 'کردستان' },
  'سروآباد': { city: 'سروآباد', province: 'کردستان' },
  'سقز': { city: 'سقز', province: 'کردستان' },
  'قروه': { city: 'قروه', province: 'کردستان' },
  'کامیاران': { city: 'کامیاران', province: 'کردستان' },
  'مریوان': { city: 'مریوان', province: 'کردستان' },

  // Hamadan
  'همدان': { city: 'همدان', province: 'همدان' },
  'ملایر': { city: 'ملایر', province: 'همدان' },
  'نهایی': { city: 'نهاوند', province: 'همدان' },
  'اسدآباد': { city: 'اسدآباد', province: 'همدان' },
  'بهار': { city: 'بهار', province: 'همدان' },
  'تویسرکان': { city: 'تویسرکان', province: 'همدان' },
  'رزن': { city: 'رزن', province: 'همدان' },
  'کبودرآهنگ': { city: 'کبودرآهنگ', province: 'همدان' },
  'فامنین': { city: 'فامنین', province: 'همدان' },

  // Qazvin
  'قزوین': { city: 'قزوین', province: 'قزوین' },
  'آبیک': { city: 'آبیک', province: 'قزوین' },
  'البرز': { city: 'البرز', province: 'قزوین' },
  'بویین‌زهرا': { city: 'بویین‌زهرا', province: 'قزوین' },
  'تاکستان': { city: 'تاکستان', province: 'قزوین' },
  'رودبار الموت': { city: 'رودبار الموت', province: 'قزوین' },

  // Ardebil
  'اردبیل': { city: 'اردبیل', province: 'اردبیل' },
  'پارس‌آباد': { city: 'پارس‌آباد', province: 'اردبیل' },
  'خلخال': { city: 'خلخال', province: 'اردبیل' },
  'سردرود': { city: 'سردرود', province: 'اردبیل' },
  'کوثر': { city: 'کوثر', province: 'اردبیل' },
  'گرمی': { city: 'گرمی', province: 'اردبیل' },
  'مشگین‌شهر': { city: 'مشگین‌شهر', province: 'اردبیل' },
  'نمین': { city: 'نمین', province: 'اردبیل' },
  'نیر': { city: 'نیر', province: 'اردبیل' },
};

// Common Persian suffixes/prefixes for addresses
const ADDRESS_INDICATORS = [
  'شهر', 'ش', 'شهرک', 'شهری', 'بخش', 'دهستان', 'روستا', 'ده',
  'محله', 'میدان', 'خیابان', 'خ', 'کوچه', 'ک', 'پلاک', 'پ',
  'بلوار', 'بلو', 'پارک', 'مجتمع', 'سازمان', 'مرکز', 'بازار'
];

// Province names for fallback matching
const PROVINCE_NAMES = [
  'تهران', 'البرز', 'اصفهان', 'فارس', 'خراسان رضوی', 'خراسان شمالی', 'خراسان جنوبی',
  'خوزستان', 'آذربایجان شرقی', 'آذربایجان غربی', 'مازندران', 'گیلان', 'گلستان',
  'قم', 'سمنان', 'یزد', 'کرمان', 'کرمانشاه', 'هرمزگان', 'لرستان', 'مرکزی',
  'زنجان', 'بوشهر', 'چهارمحال و بختیاری', 'سیستان و بلوچستان', 'کهگیلویه و بویراحمد',
  'کردستان', 'همدان', 'قزوین', 'اردبیل'
];

/**
 * Extract city and province from an Iranian address string
 * @param {string} address - Full address text
 * @returns {Object} { city, province } or null if not found
 */
function extractCityProvince(address) {
  if (!address || typeof address !== 'string') return null;

  const cleanAddress = address.trim();

  // Strategy 1: Direct city name match from map
  for (const [cityName, info] of Object.entries(CITY_PROVINCE_MAP)) {
    // Check for exact word match or with common separators
    const regex = new RegExp(`(^|[،،\\s\\-\\(\\)])${escapeRegExp(cityName)}($|[،،\\s\\-\\(\\)])`, 'i');
    if (regex.test(cleanAddress)) {
      return { city: info.city, province: info.province };
    }
  }

  // Strategy 2: Look for province names in address
  for (const province of PROVINCE_NAMES) {
    const regex = new RegExp(`(^|[،،\\s\\-\\(\\)])${escapeRegExp(province)}($|[،،\\s\\-\\(\\)])`, 'i');
    if (regex.test(cleanAddress)) {
      // Try to find a city in the same province
      const provinceCities = Object.entries(CITY_PROVINCE_MAP)
        .filter(([_, info]) => info.province === province)
        .map(([city]) => city);

      for (const city of provinceCities) {
        const cityRegex = new RegExp(`(^|[،،\\s\\-\\(\\)])${escapeRegExp(city)}($|[،،\\s\\-\\(\\)])`, 'i');
        if (cityRegex.test(cleanAddress)) {
          return { city, province };
        }
      }

      // Return province with unknown city
      return { city: null, province };
    }
  }

  // Strategy 3: Parse address components (e.g., "تهران، خیابان ولعصر، پلاک ۱۲۳")
  // Split by common separators and check each part
  const parts = cleanAddress.split(/[،،،،،\n]/).map(p => p.trim()).filter(p => p.length > 0);

  for (const part of parts) {
    for (const [cityName, info] of Object.entries(CITY_PROVINCE_MAP)) {
      if (part.includes(cityName)) {
        // Verify it's a city mention, not part of a street name
        if (part.length <= cityName.length + 5 ||
            part.startsWith(cityName) ||
            part.endsWith(cityName) ||
            part.match(new RegExp(`(^|\\s)${escapeRegExp(cityName)}(\\s|$)`))) {
          return { city: info.city, province: info.province };
        }
      }
    }
  }

  return null;
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Process a batch of records
 */
async function processBatch(table, columns, batchSize, offset, dryRun) {
  const selectQuery = `
    SELECT id, ${columns.pickup_address}, ${columns.dropoff_address}
    FROM ${table}
    WHERE (${columns.pickup_city} IS NULL OR ${columns.dropoff_city} IS NULL)
    ORDER BY created_at
    LIMIT $1 OFFSET $2
  `;

  const result = await pool.query(selectQuery, [batchSize, offset]);
  const records = result.rows;

  if (records.length === 0) return { processed: 0, updated: 0 };

  let updated = 0;

  for (const record of records) {
    const pickupInfo = extractCityProvince(record[columns.pickup_address]);
    const dropoffInfo = extractCityProvince(record[columns.dropoff_address]);

    const updates = [];
    const params = [record.id];
    let paramIndex = 2;

    if (pickupInfo) {
      if (pickupInfo.city) {
        updates.push(`${columns.pickup_city} = $${paramIndex++}`);
        params.push(pickupInfo.city);
      }
      if (pickupInfo.province) {
        updates.push(`${columns.pickup_province} = $${paramIndex++}`);
        params.push(pickupInfo.province);
      }
    }

    if (dropoffInfo) {
      if (dropoffInfo.city) {
        updates.push(`${columns.dropoff_city} = $${paramIndex++}`);
        params.push(dropoffInfo.city);
      }
      if (dropoffInfo.province) {
        updates.push(`${columns.dropoff_province} = $${paramIndex++}`);
        params.push(dropoffInfo.province);
      }
    }

    if (updates.length > 0) {
      const updateQuery = `
        UPDATE ${table}
        SET ${updates.join(', ')}
        WHERE id = $1
      `;

      if (!dryRun) {
        await pool.query(updateQuery, params);
      }
      updated++;
    }
  }

  return { processed: records.length, updated };
}

/**
 * Main backfill function
 */
async function backfillCityProvince(options = {}) {
  const { dryRun = false, batchSize = 100 } = options;

  console.log('Starting city/province backfill...');
  console.log(`Mode: ${dryRun ? 'DRY RUN' : 'LIVE'}`);
  console.log(`Batch size: ${batchSize}`);

  // Tables to process
  const tables = [
    {
      name: 'rides',
      columns: {
        pickup_address: 'pickup_address',
        dropoff_address: 'dropoff_address',
        pickup_city: 'pickup_city',
        pickup_province: 'pickup_province',
        dropoff_city: 'dropoff_city',
        dropoff_province: 'dropoff_province'
      }
    },
    {
      name: 'ride_requests',
      columns: {
        pickup_address: 'pickup_address',
        dropoff_address: 'dropoff_address',
        pickup_city: 'pickup_city',
        pickup_province: 'pickup_province',
        dropoff_city: 'dropoff_city',
        dropoff_province: 'dropoff_province'
      }
    }
  ];

  for (const table of tables) {
    console.log(`\nProcessing ${table.name}...`);

    // Count total records needing update
    const countQuery = `
      SELECT COUNT(*) FROM ${table.name}
      WHERE ${table.columns.pickup_city} IS NULL OR ${table.columns.dropoff_city} IS NULL
    `;
    const countResult = await pool.query(countQuery);
    const total = parseInt(countResult.rows[0].count);
    console.log(`  Total records needing update: ${total}`);

    if (total === 0) {
      console.log(`  ${table.name} already up to date`);
      continue;
    }

    let offset = 0;
    let totalProcessed = 0;
    let totalUpdated = 0;

    while (true) {
      const result = await processBatch(table.name, table.columns, batchSize, offset, dryRun);
      totalProcessed += result.processed;
      totalUpdated += result.updated;

      console.log(`  Batch: processed=${result.processed}, updated=${result.updated}`);

      if (result.processed === 0) break;
      offset += batchSize;

      // Progress indicator
      if (totalProcessed % (batchSize * 5) === 0) {
        console.log(`  Progress: ${totalProcessed}/${total} (${Math.round(totalProcessed/total*100)}%)`);
      }
    }

    console.log(`  ${table.name} complete: ${totalProcessed} processed, ${totalUpdated} updated`);
  }

  console.log('\nBackfill complete!');
}

// Parse command line arguments
const args = process.argv.slice(2);
const options = {
  dryRun: args.includes('--dry-run'),
  batchSize: parseInt(args.find(a => a.startsWith('--batch-size='))?.split('=')[1] || '100', 10)
};

// Run the backfill
backfillCityProvince(options)
  .then(() => {
    console.log('Script completed successfully');
    process.exit(0);
  })
  .catch(err => {
    console.error('Backfill failed:', err);
    process.exit(1);
  })
  .finally(() => {
    pool.end();
  });