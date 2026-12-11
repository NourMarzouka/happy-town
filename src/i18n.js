// English and Arabic text. English is the key; Arabic is looked up when Arabic is chosen.
const AR = {
  'Happy Town': 'المدينة السعيدة',
  'Build a town and make everyone smile!': 'ابنِ مدينة واجعل الجميع يبتسمون!',
  'Adventures': 'مغامرات',
  'Snow storm': 'عاصفة ثلجية',
  'Fire rescue': 'إنقاذ من الحريق',
  'Get well': 'سلامتك',
  "Kids' town": 'مدينة الأطفال',
  'Start a brand new town?': 'هل تريد بناء مدينة جديدة؟',
  'Hooray!': 'أحسنت!',
  'Adventure complete!': 'انتهت المغامرة!',
  'You did it all! Keep building!': 'أنجزت كل شيء! واصل البناء!',
  // for parents
  '🤍 Designed by Nour Eldin Salah — a sadaqah jariyah for his parents, may God forgive them': '🤍 تصميم: نور الدين صلاح — صدقة جارية عن والديه، غفر الله لهما',
  '📤 Share the game': '📤 شارِك اللعبة',
  '⬇️ Play offline': '⬇️ للعب بدون إنترنت',
  '⚠️ Disclaimer': '⚠️ إخلاء مسؤولية',
  'Scan with a phone camera': 'امسح الرمز بكاميرا الجوال',
  'Share link': 'شارِك الرابط',
  '✓ Link copied': '✓ تم نسخ الرابط',
  'Scan to download the game file, then open it to play offline': 'امسح الرمز لتحميل ملف اللعبة، ثم افتحه للعب بدون إنترنت',
  '⬇️ Download': '⬇️ تحميل',
  // goals
  'Build 6 roads': 'ابنِ 6 طرق',
  'Build 3 houses': 'ابنِ 3 بيوت',
  'Make power': 'أنتج الكهرباء',
  'Bring water': 'أوصل الماء',
  'Build a playground': 'ابنِ ملعب أطفال',
  'Reach 25 people': 'صِل إلى 25 شخصًا',
  'Open a shop': 'افتح متجرًا',
  'Build a school': 'ابنِ مدرسة',
  'Build a rescue station': 'ابنِ مركز إنقاذ',
  'Make a park': 'اصنع حديقة',
  'Grow a big house': 'اجعل بيتًا يكبر',
  'Put out a fire': 'أطفئ حريقًا',
  'Build a hospital': 'ابنِ مستشفى',
  'Happy town with 8 houses': 'مدينة سعيدة فيها 8 بيوت',
  'Grow a tall apartment': 'اجعل بيتًا يصبح عمارة عالية',
  'Build a fun fair': 'ابنِ مدينة ملاهٍ',
  'Reach 150 people': 'صِل إلى 150 شخصًا',
  'Help 5 sick people': 'ساعد 5 مرضى',
  'Save 1500 coins': 'اجمع 1500 قطعة نقدية',
  'Reach 400 people': 'صِل إلى 400 شخص',
  'Super happy city (300 people)': 'مدينة سعيدة جدًا (300 شخص)',
  'Tap 10 snowy roads to clear them': 'المس 10 طرق عليها ثلج لتنظيفها',
  'Build a rescue station to send snow plows': 'ابنِ مركز إنقاذ ليرسل كاسحات الثلج',
  'Make a park to build snowmen': 'اصنع حديقة لنبني فيها رجل الثلج',
  'Keep roads clear until the storm ends': 'حافظ على الطرق نظيفة حتى تنتهي العاصفة',
  'Tap a fire to spray water on it': 'المس الحريق لترش عليه الماء',
  'Build a fire station': 'ابنِ مركز إطفاء',
  'Put out 8 fires': 'أطفئ 8 حرائق',
  'Make the town happy again': 'أعد السعادة إلى المدينة',
  'Help 8 sick people': 'ساعد 8 مرضى',
  'Make 2 parks so people stay healthy': 'اصنع حديقتين ليبقى الناس بصحة جيدة',
  'Make the town happy': 'اجعل المدينة سعيدة',
  'Build 3 playgrounds': 'ابنِ 3 ملاعب أطفال',
  'Make the town super happy': 'اجعل المدينة سعيدة جدًا',
  // buildings
  'Home': 'بيت', 'Shop': 'متجر', 'Park': 'حديقة', 'Wind turbine': 'طاحونة هواء', 'Water tower': 'خزان ماء',
  'Town hall': 'مبنى البلدية', 'Road': 'طريق', 'Playground': 'ملعب أطفال', 'Fun fair': 'مدينة ملاهٍ',
  'School': 'مدرسة', 'Hospital': 'مستشفى', 'Rescue station': 'مركز إنقاذ',
};

const KEY = 'happy-town-lang';
let lang = 'en';
try {
  lang = localStorage.getItem(KEY) || ((navigator.language || '').startsWith('ar') ? 'ar' : 'en');
} catch (e) { /* storage blocked */ }

export const t = (en) => (lang === 'ar' && AR[en]) || en;
export const getLang = () => lang;

// Translate every element that carries data-i18n="English text"
export function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('Happy Town');
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  const arrow = document.querySelector('#hint .arrow');
  if (arrow) arrow.textContent = lang === 'ar' ? '👈' : '👉';
  const b = document.getElementById('btnLang');
  if (b) b.textContent = lang === 'ar' ? '🌐 English' : '🌐 العربية';
}

export function toggleLang() {
  lang = lang === 'ar' ? 'en' : 'ar';
  try { localStorage.setItem(KEY, lang); } catch (e) { /* ignore */ }
  applyLang();
}
