const { isDepartureOpen } = require('../services/departureWindow');
const pool = require('../models/db');
const { transaction, fail, uuid } = require('../middleware/passenger');

// Iranian city -> province mapping (same as backfill script)
const CITY_PROVINCE_MAP = {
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
  'کرج': { city: 'کرج', province: 'البرز' },
  'نظرآباد': { city: 'نظرآباد', province: 'البرز' },
  'طالقان': { city: 'طالقان', province: 'البرز' },
  'اسارا': { city: 'اسارا', province: 'البرز' },
  'اشتهارد': { city: 'اشتهارد', province: 'البرز' },
  'چهارباغ': { city: 'چهارباغ', province: 'البرز' },
  'محمدشهر': { city: 'محمدشهر', province: 'البرز' },
  'مهدی‌شهر': { city: 'مهدی‌شهر', province: 'البرز' },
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
  'گلپایگان': { city: 'گلپایگان', province: 'اصفهان' },
  'لنجان': { city: 'لنجان', province: 'اصفهان' },
  'مبارکه': { city: 'مبارکه', province: 'اصفهان' },
  'نایین': { city: 'نایین', province: 'اصفهان' },
  'ورزنه': { city: 'ورزنه', province: 'اصفهان' },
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
  'خوشاب': { city: 'خوشاب', province: 'خراسان رضوی' },
  'داوودآباد': { city: 'داوودآباد', province: 'خراسان رضوی' },
  'زبرخان': { city: 'زبرخان', province: 'خراسان رضوی' },
  'صلطانی': { city: 'صلطانی', province: 'خراسان رضوی' },
  'طرقبه': { city: 'طرقبه', province: 'خراسان رضوی' },
  'فیروزه': { city: 'فیروزه', province: 'خراسان رضوی' },
  'کلات': { city: 'کلات', province: 'خراسان رضوی' },
  'مه‌ولات': { city: 'مه‌ولات', province: 'خراسان رضوی' },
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
  'هفتکل': { city: 'هفتکل', province: 'خوزستان' },
  'هویزه': { city: 'هویزه', province: 'خوزستان' },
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
  'میانه': { city: 'میانه', province: 'آذربایجان شرقی' },
  'ورزقان': { city: 'ورزقان', province: 'آذربایجان شرقی' },
  'هشترود': { city: 'هشترود', province: 'آذربایجان شرقی' },
  'هرس': { city: 'هرس', province: 'آذربایجان شرقی' },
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
  'شفیعی': { city: 'شفیعی', province: 'کرمان' },
  'عنبرآباد': { city: 'عنبرآباد', province: 'کرمان' },
  'فهرج': { city: 'فهرج', province: 'کرمان' },
  'قلعه‌گنج': { city: 'قلعه‌گنج', province: 'کرمان' },
  'کوهبنان': { city: 'کوهبنان', province: 'کرمان' },
  'گله‌دری': { city: 'گله‌دری', province: 'کرمان' },
  'ماهان': { city: 'ماهان', province: 'کرمان' },
  'منوجان': { city: 'منوجان', province: 'کرمان' },
  'نرماشیر': { city: 'نرماشیر', province: 'کرمان' },
  'ساری': { city: 'ساری', province: 'مازندران' },
  'بابل': { city: 'بابل', province: 'مازندران' },
  'آمل': { city: 'آمل', province: 'مازندران' },
  'بابلسر': { city: 'بابلسر', province: 'مازندران' },
  'بهشهر': { city: 'بهشهر', province: 'مازندران' },
  'تنکابن': { city: 'تنکابن', province: 'مازندران' },
  'چالوس': { city: 'چالوس', province: 'مازندران' },
  'رامسر': { city: 'رامسر', province: 'مازندران' },
  'سوادکوه': { city: 'سوادکوه', province: 'مازندران' },
  'قائم‌شهر': { city: 'قائم‌شهر', province: 'مازندران' },
  'کلاردشت': { city: 'کلاردشت', province: 'مازندران' },
  'محمودآباد': { city: 'محمودآباد', province: 'مازندران' },
  'نکا': { city: 'نکا', province: 'مازندران' },
  'نور': { city: 'نور', province: 'مازندران' },
  'نوشهر': { city: 'نوشهر', province: 'مازندران' },
  'رشت': { city: 'رشت', province: 'گیلان' },
  'بندرانزلی': { city: 'بندرانزلی', province: 'گیلان' },
  'لاهیجان': { city: 'لاهیجان', province: 'گیلان' },
  'رودسر': { city: 'رودسر', province: 'گیلان' },
  'رودبار': { city: 'رودبار', province: 'گیلان' },
  'سنگر': { city: 'سنگر', province: 'گیلان' },
  'شفت': { city: 'شت', province: 'گیلان' },
  'صومعه‌سرا': { city: 'صومعه‌سرا', province: 'گیلان' },
  'طوالش': { city: 'طوالش', province: 'گیلان' },
  'فومن': { city: 'فومن', province: 'گیلان' },
  'لنگرود': { city: 'لنگرود', province: 'گیلان' },
  'ماسال': { city: 'ماسال', province: 'گیلان' },
  'مانجیل': { city: 'مانجیل', province: 'گیلان' },
  'گرگان': { city: 'گرگان', province: 'گلستان' },
  'گنبد کاووس': { city: 'گنبد کاووس', province: 'گلستان' },
  'علی‌آباد': { city: 'علی‌آباد', province: 'گلستان' },
  'کردکوی': { city: 'کردکوی', province: 'گلستان' },
  'کلاله': { city: 'کلاله', province: 'گلستان' },
  'مراوه‌تپه': { city: 'مراوه‌تپه', province: 'گلستان' },
  'مینودشت': { city: 'مینودشت', province: 'گلستان' },
  'قم': { city: 'قم', province: 'قم' },
  'سمنان': { city: 'سمنان', province: 'سمنان' },
  'شاهرود': { city: 'شاهرود', province: 'سمنان' },
  'دامغان': { city: 'دامغان', province: 'سمنان' },
  'گرمسار': { city: 'گرمسار', province: 'سمنان' },
  'مهدیشهر': { city: 'مهدیشهر', province: 'سمنان' },
  'میامی': { city: 'میامی', province: 'سمنان' },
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
  'کرمانشاه': { city: 'کرمانشاه', province: 'کرمانشاه' },
  'اسلام‌آبادغرب': { city: 'اسلام‌آبادغرب', province: 'کرمانشاه' },
  'پاوه': { city: 'پاوه', province: 'کرمانشاه' },
  'جوانرود': { city: 'جوانرود', province: 'کرمانشاه' },
  'دالاهو': { city: 'دالاهو', province: 'کرمانشاه' },
  'روانسر': { city: 'روانسر', province: 'کرمانشاه' },
  'سرپل ذهاب': { city: 'سرپل ذهاب', province: 'کرمانشاه' },
  'سنقر': { city: 'سنقر', province: 'کرمانشاه' },
  'قصرشیرین': { city: 'قصرشیرین', province: 'کرمانشاه' },
  'کنگاور': { city: 'کنگاور', province: 'کرمانشاه' },
  'گیلانغرب': { city: 'گیلانغرب', province: 'کرمانشاه' },
  'هرسین': { city: 'هرسین', province: 'کرمانشاه' },
  'بندرعباس': { city: 'بندرعباس', province: 'هرمزگان' },
  'قشم': { city: 'قشم', province: 'هرمزگان' },
  'بندر لنگه': { city: 'بندر لنگه', province: 'هرمزگان' },
  'میناب': { city: 'میناب', province: 'هرمزگان' },
  'جاسک': { city: 'جاسک', province: 'هرمزگان' },
  'حاجی‌آباد': { city: 'حاجی‌آباد', province: 'هرمزگان' },
  'رودان': { city: 'رودان', province: 'هرمزگان' },
  'سیرک': { city: 'سیرک', province: 'هرمزگان' },
  'پارسیان': { city: 'پارسیان', province: 'هرمزگان' },
  'بستک': { city: 'بستک', province: 'هرمزگان' },
  'کنگ': { city: 'کنگ', province: 'هرمزگان' },
  'گازک': { city: 'گازک', province: 'هرمزگان' },
  'خرم‌آباد': { city: 'خرم‌آباد', province: 'لرستان' },
  'بروجرد': { city: 'بروجرد', province: 'لرستان' },
  'الیگودرز': { city: 'الیگودرز', province: 'لرستان' },
  'دورود': { city: 'دورود', province: 'لرستان' },
  'کوهدشت': { city: 'کوهدشت', province: 'لرستان' },
  'معمولان': { city: 'معمولان', province: 'لرستان' },
  'پلدختر': { city: 'پلدختر', province: 'لرستان' },
  'ازنا': { city: 'ازنا', province: 'لرستان' },
  'دلفان': { city: 'دلفان', province: 'لرستان' },
  'سلسله': { city: 'سلسله', province: 'لرستان' },
  'اراک': { city: 'اراک', province: 'مرکزی' },
  'سروییه': { city: 'سروییه', province: 'مرکزی' },
  'تفرش': { city: 'تفرش', province: 'مرکزی' },
  'خمین': { city: 'خمین', province: 'مرکزی' },
  'دلیجان': { city: 'دلیجان', province: 'مرکزی' },
  'زرندیه': { city: 'زرندیه', province: 'مرکزی' },
  'ساوه': { city: 'ساوه', province: 'مرکزی' },
  'شازند': { city: 'شازند', province: 'مرکزی' },
  'کمیجان': { city: 'کمیجان', province: 'مرکزی' },
  'محلات': { city: 'محلات', province: 'مرکزی' },
  'زنجان': { city: 'زنجان', province: 'زنجان' },
  'ابهر': { city: 'ابهر', province: 'زنجان' },
  'خدابنده': { city: 'خدابنده', province: 'زنجان' },
  'خرمدره': { city: 'خرمدره', province: 'زنجان' },
  'مجین': { city: 'مجین', province: 'زنجان' },
  'سلطانیه': { city: 'سلطانیه', province: 'زنجان' },
  'طارم': { city: 'طارم', province: 'زنجان' },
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
  'شهرکرد': { city: 'شهرکرد', province: 'چهارمحال و بختیاری' },
  'بروجن': { city: 'بروجن', province: 'چهارمحال و بختیاری' },
  'اردل': { city: 'اردل', province: 'چهارمحال و بختیاری' },
  'فارسان': { city: 'فارسان', province: 'چهارمحال و بختیاری' },
  'کوهرنگ': { city: 'کوهرنگ', province: 'چهارمحال و بختیاری' },
  'لردگان': { city: 'لردگان', province: 'چهارمحال و بختیاری' },
  'بیرجند': { city: 'بیرجند', province: 'خراسان جنوبی' },
  'قائنات': { city: 'قائنات', province: 'خراسان جنوبی' },
  'نهبندان': { city: 'نهبندان', province: 'خراسان جنوبی' },
  'فردوس': { city: 'فردوس', province: 'خراسان جنوبی' },
  'درمیان': { city: 'درمیان', province: 'خراسان جنوبی' },
  'سرایان': { city: 'سرایان', province: 'خراسان جنوبی' },
  'سربیشه': { city: 'سربیشه', province: 'خراسان جنوبی' },
  'طبس': { city: 'طبس', province: 'خراسان جنوبی' },
  'زیرکوه': { city: 'زیرکوه', province: 'خراسان جنوبی' },
  'بجنورد': { city: 'بجنورد', province: 'خراسان شمالی' },
  'شیروان': { city: 'شیروان', province: 'خراسان شمالی' },
  'اسفراین': { city: 'اسفراین', province: 'خراسان شمالی' },
  'فاروج': { city: 'فاروج', province: 'خراسان شمالی' },
  'جعفرآباد': { city: 'جعفرآباد', province: 'خراسان شمالی' },
  'راز و جرگلان': { city: 'راز و جرگلان', province: 'خراسان شمالی' },
  'مانه و سملقان': { city: 'مانه و سملقان', province: 'خراسان شمالی' },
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
  'یاسوج': { city: 'یاسوج', province: 'کهگیلویه و بویراحمد' },
  'دوگنبدان': { city: 'دوگنبدان', province: 'کهگیلویه و بویراحمد' },
  'دهدشت': { city: 'دهدشت', province: 'کهگیلویه و بویراحمد' },
  'سوگند': { city: 'سوگند', province: 'کهگیلویه و بویراحمد' },
  'چرام': { city: 'چرام', province: 'کهگیلویه و بویراحمد' },
  'باشت': { city: 'باشت', province: 'کهگیلویه و بویراحمد' },
  'گچساران': { city: 'گچساران', province: 'کهگیلویه و بویراحمد' },
  'لیکک': { city: 'لیکک', province: 'کهگیلویه و بویراحمد' },
  'مارون': { city: 'مارون', province: 'کهگیلویه و بویراحمد' },
  'سنندج': { city: 'سنندج', province: 'کردستان' },
  'بانه': { city: 'بانه', province: 'کردستان' },
  'بیجار': { city: 'بیجار', province: 'کردستان' },
  'دیواندره': { city: 'دیواندره', province: 'کردستان' },
  'سروآباد': { city: 'سروآباد', province: 'کردستان' },
  'سقز': { city: 'سقز', province: 'کردستان' },
  'قروه': { city: 'قروه', province: 'کردستان' },
  'کامیاران': { city: 'کامیاران', province: 'کردستان' },
  'مریوان': { city: 'مریوان', province: 'کردستان' },
  'همدان': { city: 'همدان', province: 'همدان' },
  'ملایر': { city: 'ملایر', province: 'همدان' },
  'نهاوند': { city: 'نهاوند', province: 'همدان' },
  'اسدآباد': { city: 'اسدآباد', province: 'همدان' },
  'بهار': { city: 'بهار', province: 'همدان' },
  'تویسرکان': { city: 'تویسرکان', province: 'همدان' },
  'رزن': { city: 'رزن', province: 'همدان' },
  'کبودرآهنگ': { city: 'کبودرآهنگ', province: 'همدان' },
  'فامنین': { city: 'فامنین', province: 'همدان' },
  'قزوین': { city: 'قزوین', province: 'قزوین' },
  'آبیک': { city: 'آبیک', province: 'قزوین' },
  'البرز': { city: 'البرز', province: 'قزوین' },
  'بویین‌زهرا': { city: 'بویین‌زهرا', province: 'قزوین' },
  'تاکستان': { city: 'تاکستان', province: 'قزوین' },
  'رودبار الموت': { city: 'رودبار الموت', province: 'قزوین' },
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

function extractCityProvince(address) {
  if (!address || typeof address !== 'string') return { city: null, province: null };
  const cleanAddress = address.trim();
  // Longest match first
  const sortedCities = Object.keys(CITY_PROVINCE_MAP).sort((a, b) => b.length - a.length);
  for (const cityName of sortedCities) {
    if (cleanAddress.includes(cityName)) {
      return CITY_PROVINCE_MAP[cityName];
    }
  }
  return { city: null, province: null };
}

function validate(body) {
  if (body.notes!==undefined&&(typeof body.notes!=='string'||body.notes.length>1000||body.notes.includes('\0'))) return 'توضیحات سفر باید حداکثر ۱۰۰۰ نویسه باشد.';
  const points = [...(Array.isArray(body.starts) ? body.starts : []), ...(Array.isArray(body.ends) ? body.ends : [])];
  if (!Array.isArray(body.starts) || !body.starts.length || !Array.isArray(body.ends) || !body.ends.length || points.length > 50) return 'مبدا و مقصد معتبر انتخاب کنید.';
  if (points.some(p => !p || !Number.isFinite(p.lat) || !Number.isFinite(p.lng) || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180 || typeof p.address !== 'string' || !p.address.trim() || p.address.length > 2000)) return 'مختصات و آدرس نقاط معتبر نیست.';
  if (!Number.isInteger(body.personCount) || body.personCount < 1 || body.personCount > 8) return 'تعداد مسافران معتبر نیست.';
  if (![body.luggageCount, body.bagCount].every(n => Number.isInteger(n) && n >= 0 && n <= 10)) return 'تعداد بار معتبر نیست.';
  if (typeof body.packageId !== 'string' || !uuid(body.packageId)) return 'پکیج سفر را انتخاب کنید.';
  if (typeof body.clientReference !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(body.clientReference)) return 'شناسه درخواست معتبر نیست.';
  if (typeof body.scheduledAt !== 'string' || !isDepartureOpen(body.scheduledAt)) return 'زمان حرکت گذشته است؛ زمان جدیدی انتخاب کنید.';
  const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', { timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',numberingSystem:'latn' }).formatToParts(new Date(body.scheduledAt));
  const get = type => parts.find(part=>part.type===type)?.value;
  if (body.date !== `${get('year')}-${get('month')}-${get('day')}` || body.time !== `${get('hour')}:${get('minute')}`) return 'تاریخ و ساعت حرکت با زمان ثبت رزرو هماهنگ نیست.';
  if (typeof body.hasAnimals !== 'boolean' || (body.hasAnimals && (typeof body.animalType !== 'string' || !body.animalType.trim() || body.animalType.length > 200))) return 'نوع حیوان همراه را وارد کنید.';
  return null;
}
exports.validate = validate;
const createReservation = async (req, res, manual = null) => {
  if (req.user?.role !== 'passenger' || !uuid(req.user?.userId)) return res.status(403).json({ error: 'ثبت رزرو فقط برای حساب مسافر امکان‌پذیر است.' });
  const body = req.body || {};
  const error = validate(body);
  if (error) return res.status(400).json({ error });
  const first = body.starts[0], last = body.ends[body.ends.length - 1];
  // Extract city/province from addresses
  const pickupInfo = extractCityProvince(first.address);
  const dropoffInfo = extractCityProvince(last.address);
  // All stops and luggage details remain attached to the request before driver allocation.
  const details = { starts: body.starts.map(({lat,lng,address})=>({lat,lng,address})), ends: body.ends.map(({lat,lng,address})=>({lat,lng,address})), date: body.date, time: body.time, personCount: body.personCount, luggageCount: body.luggageCount, bagCount: body.bagCount, hasAnimals: body.hasAnimals, animalType: body.hasAnimals ? body.animalType : '', packageId: body.packageId };
  const notes=body.notes?.trim()||'';
  try {
    const result = await transaction(async client => {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`${req.user.userId}:${body.clientReference}`]);
      const existing=await client.query('SELECT id,status,scheduled_at,created_at,booking_details FROM ride_requests WHERE passenger_id=$1 AND client_reference=$2',[req.user.userId,body.clientReference]);
      if(existing.rowCount){
        const previous=existing.rows[0],stored=previous.booking_details;
        const same=Object.keys(details).every(key=>JSON.stringify(stored?.[key])===JSON.stringify(details[key]))&&(stored?.notes||'')===notes;
        if(!same||new Date(previous.scheduled_at).getTime()!==Date.parse(body.scheduledAt)||(stored?.manualDispatch?.payment||null)!==(manual?.mode||null))fail(409,'این شناسه قبلاً با اطلاعات دیگری ثبت شده است؛ درخواست جدیدی بسازید.');
        if(manual?.mode==='receipt'){
          const {rowCount}=await client.query("SELECT 1 FROM payment_gateway_transactions WHERE request_id=$1 AND gateway='manual_transfer' AND purpose='deposit' AND reference_id=$2 AND amount=$3",[previous.id,manual.receipt.code,manual.receipt.amount]);
          if(!rowCount)fail(409,'برای این رزرو فیش دیگری قبلاً ثبت شده است.');
        }
        const {booking_details,...reservation}=previous;
        return {reservation,reused:true};
      }
      if(!uuid(body.quoteId))fail(400,'ابتدا قیمت سفر را در صفحه انتخاب ناوگان دریافت کنید.');
      const quote=await require('../services/fareQuotes').loadQuote(client,req.user.userId,body);
      const fare = await client.query("SELECT id,car_class FROM base_fares WHERE id=$1 AND is_active=true AND ride_type IN ('intercity','normal')", [body.packageId]);
      if (!fare.rowCount) fail(400,'پکیج انتخابی فعال نیست؛ دوباره ناوگان را انتخاب کنید.');
      if(fare.rows[0].car_class!==quote.fare.car_class)fail(409,'کلاس ناوگان تغییر کرده است؛ قیمت را دوباره دریافت کنید.');
      if(notes)details.notes=notes;
      if(manual)details.manualDispatch={operatorId:manual.operatorId,payment:manual.mode};
      if(quote.route.legs)details.routeLegs=quote.route.legs;
      details.vehicle = fare.rows[0].car_class;
      details.fare={amount:quote.fare.amount,currency:'IRR',breakdown:quote.fare.breakdown,warnings:quote.fare.warnings,quoteId:body.quoteId};
      const inserted = await client.query(`INSERT INTO ride_requests
        (passenger_id, car_class, pickup_location, pickup_address, pickup_city, pickup_province, dropoff_location, dropoff_address, dropoff_city, dropoff_province, passenger_count, scheduled_at, status, client_reference, booking_details, estimated_fare, distance_km, duration_minutes, route_polyline, surge_multiplier, notes, ride_type)
        VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3,$4),4326)::geography, $5, $6, $7, ST_SetSRID(ST_MakePoint($8,$9),4326)::geography, $10, $11, $12, $13, $14, $24::ride_status, $15, $16::jsonb, $17, $18, $19, $20, $21, $22, $23)
        ON CONFLICT (passenger_id, client_reference) WHERE client_reference IS NOT NULL DO NOTHING
        RETURNING id,status,scheduled_at,created_at`,
        [req.user.userId, fare.rows[0].car_class, first.lng, first.lat, first.address, pickupInfo.city, pickupInfo.province, last.lng, last.lat, last.address, dropoffInfo.city, dropoffInfo.province, body.personCount, body.scheduledAt, body.clientReference, JSON.stringify(details), quote.fare.amount, quote.route.meters/1000, Math.ceil(quote.route.seconds/60), quote.polyline, quote.fare.breakdown.find(line=>line.type==='surge')?.multiplier||'1', notes||null, quote.route.ride_type, manual?.mode==='direct'||manual?.mode==='receipt'?'pending':'awaiting_deposit']);
      if (!inserted.rowCount) {
        const old = await client.query('SELECT id,status,scheduled_at,created_at FROM ride_requests WHERE passenger_id=$1 AND client_reference=$2 AND booking_details=$3::jsonb AND scheduled_at=$4::timestamptz',[req.user.userId,body.clientReference,JSON.stringify(details),body.scheduledAt]);
        if(!old.rowCount)fail(409,'این شناسه قبلاً با اطلاعات دیگری ثبت شده است؛ درخواست جدیدی بسازید.');
        return {reservation:old.rows[0],reused:true};
      }
      if(manual?.mode==='receipt'){
        const deposit=require('../services/driverRideSettlement').companyPortion(quote.fare.amount).toString();
        if(manual.receipt.amount!==deposit)fail(400,'مبلغ فیش باید برابر پیش‌پرداخت استعلام باشد.');
        const {rows:[payment]}=await client.query("INSERT INTO payment_gateway_transactions(user_id,request_id,gateway,amount,status,purpose,paid_at,reference_id) VALUES($1,$2,'manual_transfer',$3,'completed','deposit',$4,$5) RETURNING id",[req.user.userId,inserted.rows[0].id,deposit,manual.receipt.paidAt,manual.receipt.code]);
        await client.query('INSERT INTO manual_payment_receipts(payment_id,operator_id,tracking_code,paid_at,receipt_mime,receipt) VALUES($1,$2,$3,$4,$5,$6)',[payment.id,manual.operatorId,manual.receipt.code,manual.receipt.paidAt,manual.receipt.mime,manual.receipt.bytes]);
      }
      return {reservation:inserted.rows[0],reused:false};
    });
    res.status(result.reused?200:201).json({reservation:result.reservation});
  } catch (err) {
    if(err.status)return res.status(err.status).json({error:err.message});
    if(err.code==='23505')return res.status(409).json({error:'این شماره پیگیری قبلاً ثبت شده است.'});
    console.error('Create passenger reservation error:', err.code);
    res.status(500).json({ error: 'ثبت رزرو انجام نشد؛ لطفاً دوباره تلاش کنید.' });
  }
};
exports.createReservation = (req,res) => createReservation(req,res);
exports.createManualDispatch = (req,res,manual) => createReservation({user:{role:'passenger',userId:req.body.passengerId},body:req.body},res,{...manual,operatorId:req.user.userId});

exports.getPackages = async (req, res) => {
  if (req.user?.role !== 'passenger') return res.status(403).json({error:'این مسیر مخصوص مسافران است.'});
  try {
    res.json({packages:await require('../services/fareQuotes').catalog(),currency:'IRR'});
  } catch(err) { console.error('Passenger packages error:',err.code);res.status(500).json({error:'دریافت پکیج‌ها انجام نشد.'}); }
};
exports.getReservations = async(req,res)=>{
 const {page}=require('../middleware/passenger');const p=page(req.query);
 const result=await pool.query("SELECT q.id,COALESCE((SELECT r.status::text FROM rides r WHERE r.request_id=q.id AND r.passenger_id=$1 AND NOT (r.status='cancelled' AND EXISTS(SELECT 1 FROM driver_profiles dp WHERE dp.id=r.driver_id AND dp.user_id=r.cancelled_by)) ORDER BY r.created_at DESC,r.id DESC LIMIT 1),q.status::text) AS status,q.scheduled_at,q.created_at,q.client_reference,q.booking_details FROM ride_requests q WHERE q.passenger_id=$1 AND q.client_reference IS NOT NULL ORDER BY q.created_at DESC,q.id DESC LIMIT $2 OFFSET $3",[req.user.userId,p.limit,p.offset]);res.json({reservations:result.rows,page:p.page,limit:p.limit});
};
