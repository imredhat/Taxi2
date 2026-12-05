import * as Location from 'expo-location';

export async function getBrowserLocation() {
  if (!globalThis.isSecureContext || !globalThis.navigator?.geolocation) {
    throw new Error('موقعیت‌یابی مرورگر فقط روی HTTPS یا localhost در دسترس است.');
  }
  const options = { accuracy: Location.Accuracy.Balanced, maximumAge: 0, timeout: 15000 };
  try {
    return await Location.getCurrentPositionAsync(options);
  } catch (error) {
    const code = (error as { code?: number } | null)?.code;
    if (code === 1) throw new Error('مرورگر یا سیستم‌عامل دسترسی موقعیت را مسدود کرده است.');
    if (code === 3) throw new Error('دریافت موقعیت طول کشید؛ دوباره تلاش کنید.');
    throw new Error('مرورگر نتوانست موقعیت را پیدا کند؛ سرویس موقعیت سیستم‌عامل را بررسی کنید.');
  }
}
