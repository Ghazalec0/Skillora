// Names written in one alphabet are shown in the other one, so an Arabic page has no Latin letters in a person's name and an English page no Arabic letters.
// Common names come from a small dictionary; any other name is transliterated by simple sound rules (the stored name is never changed, only what is shown).
const PAIRS = [
  ['ahmed', 'أحمد'], ['ahmad', 'أحمد'], ['mohamed', 'محمد'], ['mohammed', 'محمد'], ['muhammad', 'محمد'], ['mahmoud', 'محمود'], ['mostafa', 'مصطفى'], ['mustafa', 'مصطفى'],
  ['ali', 'علي'], ['omar', 'عمر'], ['umar', 'عمر'], ['amr', 'عمرو'], ['youssef', 'يوسف'], ['yousef', 'يوسف'], ['yusuf', 'يوسف'], ['ibrahim', 'إبراهيم'], ['khaled', 'خالد'],
  ['khalid', 'خالد'], ['hassan', 'حسن'], ['hussein', 'حسين'], ['hosam', 'حسام'], ['hossam', 'حسام'], ['sara', 'سارة'], ['sarah', 'سارة'], ['mona', 'منى'], ['nour', 'نور'],
  ['noor', 'نور'], ['salma', 'سلمى'], ['yasmin', 'ياسمين'], ['yasmine', 'ياسمين'], ['layla', 'ليلى'], ['laila', 'ليلى'], ['aya', 'آية'], ['mariam', 'مريم'], ['maryam', 'مريم'],
  ['fatma', 'فاطمة'], ['fatima', 'فاطمة'], ['heba', 'هبة'], ['hagar', 'هاجر'], ['dina', 'دينا'], ['rana', 'رنا'], ['nada', 'ندى'], ['farah', 'فرح'], ['jana', 'جنى'], ['dalia', 'داليا'],
  ['nourhan', 'نورهان'], ['menna', 'منة'], ['mayar', 'ميار'], ['adam', 'آدم'], ['karim', 'كريم'], ['tamer', 'تامر'], ['tarek', 'طارق'], ['ziad', 'زياد'], ['mark', 'مارك'],
  ['ayman', 'أيمن'], ['sameh', 'سامح'], ['yasser', 'ياسر'], ['salah', 'صلاح'], ['fathy', 'فتحي'], ['samir', 'سمير'], ['adel', 'عادل'], ['reda', 'رضا'], ['kamal', 'كمال'],
  ['said', 'سعيد'], ['hamed', 'حامد'], ['nasser', 'ناصر'], ['gamal', 'جمال'], ['hegazy', 'حجازي'], ['mansour', 'منصور'], ['zaki', 'زكي'], ['fouad', 'فؤاد'], ['ashraf', 'أشرف'],
  ['magdy', 'مجدي'], ['waleed', 'وليد'], ['raafat', 'رأفت'], ['shehata', 'شحاتة'], ['abdullah', 'عبدالله'], ['abdelrahman', 'عبدالرحمن'], ['sami', 'سامي'], ['samy', 'سامي'],
  ['wael', 'وائل'], ['anwar', 'أنور'], ['farouk', 'فاروق'], ['nabil', 'نبيل'], ['saad', 'سعد'], ['hamdy', 'حمدي'], ['essam', 'عصام'], ['islam', 'إسلام'], ['ghazaleco', 'غزاليكو'],
  ['admin', 'مدير'], ['skillora', 'اسكيلورا'],
];
const EN2AR = new Map(PAIRS.map(([en, ar]) => [en, ar]));
const AR2EN = new Map(PAIRS.map(([en, ar]) => [ar, en]));
const WHOLE = { 'skillora admin': 'مدير اسكيلورا' };

const LATIN = /[A-Za-z]/;
const ARABIC = /[\u0600-\u06FF]/;
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

const DIGRAPHS = [['sh', 'ش'], ['kh', 'خ'], ['gh', 'غ'], ['th', 'ث'], ['ch', 'تش'], ['ph', 'ف'], ['ee', 'ي'], ['oo', 'و'], ['aa', 'ا'], ['ou', 'و'], ['ow', 'و'], ['ai', 'ي'], ['ay', 'ي']];
const LETTERS = { a: 'ا', b: 'ب', c: 'ك', d: 'د', e: 'ي', f: 'ف', g: 'ج', h: 'ه', i: 'ي', j: 'ج', k: 'ك', l: 'ل', m: 'م', n: 'ن', o: 'و', p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', v: 'ف', w: 'و', x: 'كس', y: 'ي', z: 'ز' };
const latinWordToArabic = (word) => {
  const w = word.toLowerCase().replace(/[^a-z]/g, '').replace(/([b-df-hj-np-tv-z])\1+/g, '$1'); // a doubled consonant is one sound
  if (EN2AR.has(w)) return EN2AR.get(w);
  let out = '';
  for (let i = 0; i < w.length; ) {
    const two = DIGRAPHS.find(([d]) => w.startsWith(d, i));
    if (two) { out += two[1]; i += 2; continue; }
    const c = w[i];
    if (c === 'c' && /[eiy]/.test(w[i + 1] || '')) out += 'س';
    else if (c === 'e' && i === w.length - 1) out += '';           // a final "e" is silent (Yasmine)
    else out += LETTERS[c] || '';
    i += 1;
  }
  return out || word;
};

const AR_LETTERS = { ا: 'a', أ: 'a', إ: 'e', آ: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'g', ح: 'h', خ: 'kh', د: 'd', ذ: 'z', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'k', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'o', ي: 'i', ى: 'a', ة: 'a', ء: '', ئ: 'e', ؤ: 'o' };
const arabicWordToLatin = (word) => {
  const clean = word.replace(/[\u064B-\u065F\u0640]/g, '');
  if (AR2EN.has(clean)) return cap(AR2EN.get(clean));
  let out = '', prevVowel = true;
  for (const ch of clean) {
    const l = AR_LETTERS[ch]; if (l === undefined) { out += ch; continue; }
    const vowel = /^[aeoi]$/.test(l);
    if (!vowel && !prevVowel) out += 'a'; // a short vowel between two consonants
    out += l; prevVowel = vowel;
  }
  return cap(out || clean);
};

// What to show for a person's name in a language: the stored name if it already is in that alphabet, otherwise its transliteration
export const localizeName = (name, lang) => {
  if (!name) return name;
  const whole = WHOLE[name.trim().toLowerCase()];
  if (lang === 'ar' && whole) return whole;
  if (lang === 'ar' && LATIN.test(name) && !ARABIC.test(name)) return name.split(/\s+/).map(latinWordToArabic).join(' ');
  if (lang === 'en' && ARABIC.test(name) && !LATIN.test(name)) return name.split(/\s+/).map(arabicWordToLatin).join(' ');
  return name;
};
