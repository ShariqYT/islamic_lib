import type { PageId, UiLanguage } from "../types";

/**
 * Interface language for the persistent chrome (navigation, page headings and
 * common actions) in English, Urdu and Arabic — mirroring the website's three
 * interface languages. Qur'an translations are handled separately by the
 * reader's own translation picker (ten languages). Strings not listed here
 * fall back to English.
 */
const chrome: Record<string, Record<UiLanguage, string>> = {
  "nav.home": { en: "Listening room", ur: "سننے کا کمرہ", ar: "غرفة الاستماع" },
  "nav.library": { en: "All recordings", ur: "تمام ریکارڈنگز", ar: "كل التسجيلات" },
  "nav.albums": { en: "Albums", ur: "البومات", ar: "الألبومات" },
  "nav.reciters": { en: "Reciters", ur: "قاری", ar: "المنشدون" },
  "nav.playlists": { en: "Playlists", ur: "پلے لسٹس", ar: "قوائم التشغيل" },
  "nav.favorites": { en: "Favorites", ur: "پسندیدہ", ar: "المفضلة" },
  "nav.recent": { en: "Recently played", ur: "حال ہی میں سنا", ar: "شُغّلت مؤخراً" },
  "nav.queue": { en: "Play queue", ur: "قطار", ar: "قائمة الانتظار" },
  "nav.folders": { en: "Folders", ur: "فولڈرز", ar: "المجلدات" },
  "nav.stats": { en: "Insights", ur: "بصیرت", ar: "الرؤى" },
  "nav.settings": { en: "Settings", ur: "ترتیبات", ar: "الإعدادات" },
  "nav.online": { en: "Online catalog", ur: "آن لائن کیٹلاگ", ar: "الكتالوج عبر الإنترنت" },
  "nav.quran": { en: "Qur'an", ur: "قرآن", ar: "القرآن" },
  "nav.worship": { en: "Prayer & dhikr", ur: "نماز اور ذکر", ar: "الصلاة والذكر" },
  "nav.downloads": { en: "Downloads", ur: "ڈاؤن لوڈز", ar: "التنزيلات" },
  "nav.account": { en: "Account", ur: "اکاؤنٹ", ar: "الحساب" },
  "section.browse": { en: "Browse", ur: "دیکھیں", ar: "تصفح" },
  "section.discover": { en: "Discover", ur: "دریافت کریں", ar: "اكتشف" },
  "section.collections": { en: "Collections", ur: "مجموعے", ar: "المجموعات" },
  "section.saved": { en: "Saved", ur: "محفوظ", ar: "المحفوظة" },
  "section.device": { en: "On this device", ur: "اس ڈیوائس پر", ar: "على هذا الجهاز" },
  "action.search": { en: "Search recordings…", ur: "ریکارڈنگ تلاش کریں…", ar: "ابحث في التسجيلات…" },
  "action.play": { en: "Play", ur: "چلائیں", ar: "تشغيل" },
  "action.pause": { en: "Pause", ur: "روکیں", ar: "إيقاف" },
  "action.cancel": { en: "Cancel", ur: "منسوخ کریں", ar: "إلغاء" },
  "action.save": { en: "Save", ur: "محفوظ کریں", ar: "حفظ" },
  "action.signIn": { en: "Sign in", ur: "سائن ان کریں", ar: "تسجيل الدخول" },
  "action.signOut": { en: "Sign out", ur: "سائن آؤٹ کریں", ar: "تسجيل الخروج" },
  "action.retry": { en: "Retry", ur: "دوبارہ کوشش کریں", ar: "إعادة المحاولة" },
};

export function t(key: string, lang: UiLanguage): string {
  return chrome[key]?.[lang] ?? chrome[key]?.en ?? key;
}

export const navLabelKey: Record<PageId, string> = {
  home: "nav.home",
  library: "nav.library",
  albums: "nav.albums",
  reciters: "nav.reciters",
  playlists: "nav.playlists",
  favorites: "nav.favorites",
  recent: "nav.recent",
  queue: "nav.queue",
  folders: "nav.folders",
  stats: "nav.stats",
  settings: "nav.settings",
  online: "nav.online",
  quran: "nav.quran",
  worship: "nav.worship",
  downloads: "nav.downloads",
  account: "nav.account",
};

/** Text direction for the interface language (Urdu and Arabic are RTL). */
export function uiDirection(lang: UiLanguage): "rtl" | "ltr" {
  return lang === "en" ? "ltr" : "rtl";
}
