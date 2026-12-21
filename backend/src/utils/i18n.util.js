import { AsyncLocalStorage } from 'node:async_hooks';
import { localizeName } from './translit.util.js';

// The website sends the language of the page in the Accept-Language header ("ar" or "en").
// Demo content (and any content that has translations) is stored in both languages in an `i18n` field:
//   { ar: { title, description, name, bio ... }, en: { ... } }
// The serializers ask for the text in the language of the page, so an Arabic page never shows English words (and the other way round).
// Content that has no `i18n` (what people write themselves) keeps its original text; the website offers "View translation" for it.
const store = new AsyncLocalStorage();

export const langMiddleware = (req, _res, next) => {
  const header = String(req.headers['accept-language'] || '').toLowerCase().trim();
  _res.vary('Accept-Language'); // a cache must not give an Arabic answer to an English page
  store.run({ lang: header.startsWith('ar') ? 'ar' : 'en' }, next);
};

export const curLang = () => store.getStore()?.lang || 'en';

// Text of a document in a language (falls back to the original field)
export const tr = (doc, field, lang = curLang()) => doc?.i18n?.[lang]?.[field] || doc?.[field];
// A person's name in the language of the page: the stored translation, else the same name written in the other alphabet
export const nameOf = (user, lang = curLang()) => {
  const stored = user?.i18n?.[lang]?.name;
  return stored || localizeName(user?.name, lang === 'original' ? 'en' : lang);
};

const CITIES = {
  Cairo: 'القاهرة', Giza: 'الجيزة', Alexandria: 'الإسكندرية', Mansoura: 'المنصورة', Tanta: 'طنطا', 'Nasr City': 'مدينة نصر', Maadi: 'المعادي',
  Heliopolis: 'مصر الجديدة', 'New Cairo': 'القاهرة الجديدة', Shubra: 'شبرا', Zamalek: 'الزمالك', Downtown: 'وسط البلد', 'El Shorouk': 'الشروق',
  'El Rehab': 'الرحاب', Haram: 'الهرم', Dokki: 'الدقي', Mohandessin: 'المهندسين', Faisal: 'فيصل', '6th of October': 'السادس من أكتوبر',
  'Sheikh Zayed': 'الشيخ زايد', Aswan: 'أسوان', Luxor: 'الأقصر', Suez: 'السويس', Ismailia: 'الإسماعيلية', 'Port Said': 'بورسعيد',
};
const CITIES_EN = Object.fromEntries(Object.entries(CITIES).map(([en, ar]) => [ar, en]));

// A city or area written in English or Arabic, shown in the language of the page
export const placeOf = (value, lang = curLang()) => (value ? (lang === 'ar' ? CITIES[value] || value : CITIES_EN[value] || value) : value);

// The search of a free text over the original and the translated fields
export const searchOr = (q, escape, fields = ['title', 'description']) => {
  const rx = new RegExp(escape(q), 'i');
  return ['', 'i18n.ar.', 'i18n.en.'].flatMap((prefix) => fields.map((field) => ({ [prefix + field]: rx })));
};
