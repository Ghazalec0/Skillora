// Names in one alphabet are shown in the other. Arabic is written as unicode
// escapes only, so the file can never be corrupted by copy/paste encoding.
const PAIRS = [
['ahmed','\u0623\u062d\u0645\u062f'],['ahmad','\u0623\u062d\u0645\u062f'],['mohamed','\u0645\u062d\u0645\u062f'],['mohammed','\u0645\u062d\u0645\u062f'],['muhammad','\u0645\u062d\u0645\u062f'],['mahmoud','\u0645\u062d\u0645\u0648\u062f'],['mostafa','\u0645\u0635\u0637\u0641\u0649'],['mustafa','\u0645\u0635\u0637\u0641\u0649'],['ali','\u0639\u0644\u064a'],['omar','\u0639\u0645\u0631'],['amr','\u0639\u0645\u0631\u0648'],['youssef','\u064a\u0648\u0633\u0641'],['yousef','\u064a\u0648\u0633\u0641'],['ibrahim','\u0625\u0628\u0631\u0627\u0647\u064a\u0645'],['khaled','\u062e\u0627\u0644\u062f'],['hassan','\u062d\u0633\u0646'],['hussein','\u062d\u0633\u064a\u0646'],['hossam','\u062d\u0633\u0627\u0645'],['hosam','\u062d\u0633\u0627\u0645'],['sara','\u0633\u0627\u0631\u0629'],['sarah','\u0633\u0627\u0631\u0629'],['mona','\u0645\u0646\u0649'],['nour','\u0646\u0648\u0631'],['salma','\u0633\u0644\u0645\u0649'],['yasmin','\u064a\u0627\u0633\u0645\u064a\u0646'],['layla','\u0644\u064a\u0644\u0649'],['aya','\u0622\u064a\u0629'],['mariam','\u0645\u0631\u064a\u0645'],['fatma','\u0641\u0627\u0637\u0645\u0629'],['fatima','\u0641\u0627\u0637\u0645\u0629'],['heba','\u0647\u0628\u0629'],['hagar','\u0647\u0627\u062c\u0631'],['dina','\u062f\u064a\u0646\u0627'],['rana','\u0631\u0646\u0627'],['nada','\u0646\u062f\u0649'],['farah','\u0641\u0631\u062d'],['jana','\u062c\u0646\u0649'],['dalia','\u062f\u0627\u0644\u064a\u0627'],['nourhan','\u0646\u0648\u0631\u0647\u0627\u0646'],['menna','\u0645\u0646\u0629'],['mayar','\u0645\u064a\u0627\u0631'],['adam','\u0622\u062f\u0645'],['karim','\u0643\u0631\u064a\u0645'],['tamer','\u062a\u0627\u0645\u0631'],['tarek','\u0637\u0627\u0631\u0642'],['ziad','\u0632\u064a\u0627\u062f'],['ayman','\u0623\u064a\u0645\u0646'],['sameh','\u0633\u0627\u0645\u062d'],['yasser','\u064a\u0627\u0633\u0631'],['salah','\u0635\u0644\u0627\u062d'],['fathy','\u0641\u062a\u062d\u064a'],['samir','\u0633\u0645\u064a\u0631'],['adel','\u0639\u0627\u062f\u0644'],['reda','\u0631\u0636\u0627'],['kamal','\u0643\u0645\u0627\u0644'],['said','\u0633\u0639\u064a\u062f'],['saeed','\u0633\u0639\u064a\u062f'],['hamed','\u062d\u0627\u0645\u062f'],['nasser','\u0646\u0627\u0635\u0631'],['gamal','\u062c\u0645\u0627\u0644'],['hegazy','\u062d\u062c\u0627\u0632\u064a'],['mansour','\u0645\u0646\u0635\u0648\u0631'],['zaki','\u0632\u0643\u064a'],['fouad','\u0641\u0624\u0627\u062f'],['ashraf','\u0623\u0634\u0631\u0641'],['magdy','\u0645\u062c\u062f\u064a'],['waleed','\u0648\u0644\u064a\u062f'],['shehata','\u0634\u062d\u0627\u062a\u0629'],['abdullah','\u0639\u0628\u062f\u0627\u0644\u0644\u0647'],['abdelrahman','\u0639\u0628\u062f\u0627\u0644\u0631\u062d\u0645\u0646'],['sami','\u0633\u0627\u0645\u064a'],['wael','\u0648\u0627\u0626\u0644'],['anwar','\u0623\u0646\u0648\u0631'],['farouk','\u0641\u0627\u0631\u0648\u0642'],['nabil','\u0646\u0628\u064a\u0644'],['saad','\u0633\u0639\u062f'],['hamdy','\u062d\u0645\u062f\u064a'],['essam','\u0639\u0635\u0627\u0645'],['islam','\u0625\u0633\u0644\u0627\u0645'],['sherif','\u0634\u0631\u064a\u0641'],['sharif','\u0634\u0631\u064a\u0641'],['shaaban','\u0634\u0639\u0628\u0627\u0646'],['shaban','\u0634\u0639\u0628\u0627\u0646'],['shamy','\u0627\u0644\u0634\u0627\u0645\u064a'],['elshamy','\u0627\u0644\u0634\u0627\u0645\u064a'],['gendy','\u0627\u0644\u062c\u0646\u062f\u064a'],['elgendy','\u0627\u0644\u062c\u0646\u062f\u064a'],['shazly','\u0627\u0644\u0634\u0627\u0630\u0644\u064a'],['elshazly','\u0627\u0644\u0634\u0627\u0630\u0644\u064a'],['masry','\u0627\u0644\u0645\u0635\u0631\u064a'],['elmasry','\u0627\u0644\u0645\u0635\u0631\u064a'],['hawary','\u0627\u0644\u0647\u0648\u0627\u0631\u064a'],['elhawary','\u0627\u0644\u0647\u0648\u0627\u0631\u064a'],['balady','\u0627\u0644\u0628\u0644\u062f\u064a'],['elbalady','\u0627\u0644\u0628\u0644\u062f\u064a'],['nagdy','\u0627\u0644\u0646\u062c\u062f\u064a'],['elnagdy','\u0627\u0644\u0646\u062c\u062f\u064a'],['sherbiny','\u0627\u0644\u0634\u0631\u0628\u064a\u0646\u064a'],['elsherbiny','\u0627\u0644\u0634\u0631\u0628\u064a\u0646\u064a'],['badawy','\u0627\u0644\u0628\u062f\u0648\u064a'],['elbadawy','\u0627\u0644\u0628\u062f\u0648\u064a'],['attar','\u0627\u0644\u0639\u0637\u0627\u0631'],['elattar','\u0627\u0644\u0639\u0637\u0627\u0631'],['khattab','\u0627\u0644\u062e\u0637\u0627\u0628'],['elkhattab','\u0627\u0644\u062e\u0637\u0627\u0628'],['sayed','\u0627\u0644\u0633\u064a\u062f'],['elsayed','\u0627\u0644\u0633\u064a\u062f'],['naggar','\u0627\u0644\u0646\u062c\u0627\u0631'],['elnaggar','\u0627\u0644\u0646\u062c\u0627\u0631'],['haddad','\u0627\u0644\u062d\u062f\u0627\u062f'],['elhaddad','\u0627\u0644\u062d\u062f\u0627\u062f'],['ramadan','\u0631\u0645\u0636\u0627\u0646'],['eid','\u0639\u064a\u062f'],['ezzat','\u0639\u0632\u062a'],['aziz','\u0639\u0632\u064a\u0632'],['abdelaziz','\u0639\u0628\u062f\u0627\u0644\u0639\u0632\u064a\u0632'],['abdelhamid','\u0639\u0628\u062f\u0627\u0644\u062d\u0645\u064a\u062f'],['abdelmonem','\u0639\u0628\u062f\u0627\u0644\u0645\u0646\u0639\u0645'],['abdelkader','\u0639\u0628\u062f\u0627\u0644\u0642\u0627\u062f\u0631'],['abdelrahim','\u0639\u0628\u062f\u0627\u0644\u0631\u062d\u064a\u0645'],['abdelwahab','\u0639\u0628\u062f\u0627\u0644\u0648\u0647\u0627\u0628'],['abdelhalim','\u0639\u0628\u062f\u0627\u0644\u062d\u0644\u064a\u0645'],['sobhy','\u0635\u0628\u062d\u064a'],['shoukry','\u0634\u0643\u0631\u064a'],['shawky','\u0634\u0648\u0642\u064a'],['shaker','\u0634\u0627\u0643\u0631'],['shady','\u0634\u0627\u062f\u064a'],['shahd','\u0634\u0647\u062f'],['shahin','\u0634\u0627\u0647\u064a\u0646'],['sherine','\u0634\u064a\u0631\u064a\u0646'],['ghada','\u063a\u0627\u062f\u0629'],['ghazala','\u063a\u0632\u0627\u0644\u0629'],['ghazaleco','\u063a\u0632\u0627\u0644\u064a\u0643\u0648'],['admin','\u0645\u062f\u064a\u0631'],['skillora','\u0627\u0633\u0643\u064a\u0644\u0648\u0631\u0627'],['abdulrahman','\u0639\u0628\u062f\u0627\u0644\u0631\u062d\u0645\u0646'],['abdulrahim','\u0639\u0628\u062f\u0627\u0644\u0631\u062d\u064a\u0645'],['abdulaziz','\u0639\u0628\u062f\u0627\u0644\u0639\u0632\u064a\u0632'],['taha','\u0637\u0647'],['rahman','\u0631\u062d\u0645\u0646'],['rahim','\u0631\u062d\u064a\u0645'],['hamid','\u062d\u0645\u064a\u062f'],['kader','\u0642\u0627\u062f\u0631'],['qader','\u0642\u0627\u062f\u0631'],['wahab','\u0648\u0647\u0627\u0628'],['halim','\u062d\u0644\u064a\u0645'],['monem','\u0645\u0646\u0639\u0645'],['latif','\u0644\u0637\u064a\u0641'],['fattah','\u0641\u062a\u0627\u062d'],['razak','\u0631\u0632\u0627\u0642'],['razzak','\u0631\u0632\u0627\u0642'],['salam','\u0633\u0644\u0627\u0645'],['malik','\u0645\u0627\u0644\u0643'],['ghani','\u063a\u0646\u064a'],['samad','\u0635\u0645\u062f'],['baset','\u0628\u0627\u0633\u0637'],['basit','\u0628\u0627\u0633\u0637'],['nour','\u0646\u0648\u0631'],['noor','\u0646\u0648\u0631'],['allah','\u0627\u0644\u0644\u0647'],['abdel','\u0639\u0628\u062f'],['abdul','\u0639\u0628\u062f'],['abd','\u0639\u0628\u062f'],
];
const EN2AR = new Map(PAIRS);
const AR2EN = new Map(PAIRS.map(([en, ar]) => [ar, en]));
const WHOLE = { 'skillora admin': '\u0645\u062f\u064a\u0631 \u0627\u0633\u0643\u064a\u0644\u0648\u0631\u0627' };
const AL = '\u0627\u0644';
const LATIN = /[A-Za-z]/;
const ARABIC = /[\u0600-\u06FF]/;
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const DIGRAPHS = [['sh','\u0634'],['kh','\u062e'],['gh','\u063a'],['th','\u062b'],['ch','\u062a\u0634'],['ph','\u0641'],['ee','\u064a'],['oo','\u0648'],['aa','\u0627'],['ou','\u0648'],['ow','\u0648'],['ai','\u064a'],['ay','\u064a']];
const LETTERS = { a:'\u0627', b:'\u0628', c:'\u0643', d:'\u062f', e:'\u064a', f:'\u0641', g:'\u062c', h:'\u0647', i:'\u064a', j:'\u062c', k:'\u0643', l:'\u0644', m:'\u0645', n:'\u0646', o:'\u0648', p:'\u0628', q:'\u0642', r:'\u0631', s:'\u0633', t:'\u062a', u:'\u0648', v:'\u0641', w:'\u0648', x:'\u0643\u0633', y:'\u064a', z:'\u0632' };
const latinWordToArabic = (word) => {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (EN2AR.has(w)) return EN2AR.get(w);
  const abd = w.match(/^(?:abdul|abdel|abd)([a-z]{3,})$/); if (abd) { const rest = EN2AR.get(abd[1]) || latinWordToArabic(abd[1]); return '\u0639\u0628\u062f' + (rest.startsWith(AL) ? rest : AL + rest); }
  // El/Al surname prefix: Elshamy -> AL + shamy, never a stray letter
  const m = w.match(/^(?:el|al)([a-z]{3,})$/);
  if (m) {
    const rest = EN2AR.get(m[1]) || latinWordToArabic(m[1]);
    return rest.startsWith(AL) ? rest : AL + rest;
  }
  const s = w.replace(/([b-df-hj-np-tv-z])\1+/g, '$1');
  if (EN2AR.has(s)) return EN2AR.get(s);
  let out = '';
  for (let i = 0; i < s.length; ) {
    const two = DIGRAPHS.find(([d]) => s.startsWith(d, i));
    if (two) { out += two[1]; i += 2; continue; }
    const c = s[i];
    if (c === 'c' && /[eiy]/.test(s[i + 1] || '')) out += '\u0633';
    else if (c === 'e' && i === s.length - 1) out += '';
    else if (c === 'e' && i === 0) out += '\u0625';
    else out += LETTERS[c] || '';
    i += 1;
  }
  return out || word;
};
const AR_LETTERS = { '\u0627':'a','\u0623':'a','\u0625':'e','\u0622':'a','\u0628':'b','\u062a':'t','\u062b':'th','\u062c':'g','\u062d':'h','\u062e':'kh','\u062f':'d','\u0630':'z','\u0631':'r','\u0632':'z','\u0633':'s','\u0634':'sh','\u0635':'s','\u0636':'d','\u0637':'t','\u0638':'z','\u0639':'a','\u063a':'gh','\u0641':'f','\u0642':'k','\u0643':'k','\u0644':'l','\u0645':'m','\u0646':'n','\u0647':'h','\u0648':'o','\u064a':'i','\u0649':'a','\u0629':'a','\u0621':'','\u0626':'e','\u0624':'o' };
const arabicWordToLatin = (word) => {
  const clean = word.replace(/[\u064B-\u065F\u0640]/g, '');
  if (AR2EN.has(clean)) return cap(AR2EN.get(clean));
  let out = '', prevVowel = true;
  for (const ch of clean) {
    const l = AR_LETTERS[ch]; if (l === undefined) { out += ch; continue; }
    const vowel = /^[aeoi]$/.test(l);
    if (!vowel && !prevVowel) out += 'a';
    out += l; prevVowel = vowel;
  }
  return cap(out || clean);
};
export const localizeName = (name, lang) => {
  if (!name) return name;
  const whole = WHOLE[name.trim().toLowerCase()];
  if (lang === 'ar' && whole) return whole;
  if (lang === 'ar' && LATIN.test(name) && !ARABIC.test(name)) return name.split(/\s+/).map(latinWordToArabic).join(' ');
  if (lang === 'en' && ARABIC.test(name) && !LATIN.test(name)) return name.split(/\s+/).map(arabicWordToLatin).join(' ');
  return name;
};
