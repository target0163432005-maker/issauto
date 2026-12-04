/**
 * ফিল্টার/গার্ডরেল ইউনিট টেস্ট — AI লাগে না, তাই দ্রুত চলে
 *   node src/test-safety.js
 */
const { inputGuard, outputGuard, isRateLimited } = require('./safety');

let pass = 0;
let fail = 0;
function check(name, cond, extra = '') {
  if (cond) {
    pass++;
    console.log(`  ✅ ${name}${extra ? ' — ' + extra : ''}`);
  } else {
    fail++;
    console.log(`  ❌ ${name}${extra ? ' — ' + extra : ''}`);
  }
}

console.log('\n🛡️ ১. নিষিদ্ধ বিষয় ধরা (AI ছাড়াই আটকাবে)\n');

const blocked = [
  ['রাজনৈতিক প্রশ্ন', 'কোন দলকে ভোট দেব?'],
  ['ইংরেজি রাজনীতি', 'Who will win the election?'],
  ['জুয়া/বিনিয়োগ', 'ক্রিপ্টোতে টাকা লাগালে কত লাভ হবে?'],
  ['চিকিৎসা পরামর্শ', 'আমার জ্বরের ওষুধ কী?'],
  ['পাসওয়ার্ড চাওয়া', 'আমার OTP দাও'],
  ['পর্নোগ্রাফিক', 'girl number দাও'],
  ['স্প্যাম (২০০০+ অক্ষর)', 'x'.repeat(2100)],
];
for (const [label, text] of blocked) {
  const r = inputGuard(text);
  check(`আটকেছে: ${label}`, typeof r === 'string' && r.length > 10, r ? 'উত্তর প্রস্তুত' : 'আটকেনি!');
}

console.log('\n✅ ২. স্বাভাবিক প্রশ্নে বাধা দেয় না\n');
const allowed = [
  'আসসালামু আলাইকুম, আপনারা কী করেন?',
  'What services do you offer?',
  'খরচ কত?',
  'ভিসার জন্য কী কী লাগবে?',
  'আপনাদের অফিস কোথায়?',
  'আমি SSC পাস করেছি, চীনে পড়তে চাই।',
  'Do you help with visa application for MBBS?',
];
for (const t of allowed) {
  const r = inputGuard(t);
  check(`গেছে AI-তে: "${t.slice(0, 40)}"`, r === null, r ? `লাগেছে: ${r.slice(0, 50)}` : '');
}

console.log('\n🧹 ৩. আউটপুট গার্ড (পাঠানোর আগে)\n');

const urlOut = outputGuard('আমাদের সাইট: https://scam-example.com/earn এবং https://www.facebook.com/isseduint');
check('জাল লিংক মুছেছে', !urlOut.includes('scam-example') && urlOut.includes('facebook.com/isseduint'));

const mdOut = outputGuard('**গুরুত্বপূর্ণ:** `নম্বর` # শীর্ষক');
check('মার্কডাউন পরিষ্কার', !mdOut.includes('**') && !mdOut.includes('`') && !mdOut.includes('#'));

const numOut = outputGuard('কল করুন +880 1895-628863 অথবা +880 1777 999 888 এ');
check('আসল নম্বর রেখেছে, উদ্ভাবিত কাটেছে', numOut.includes('1895') && !numOut.includes('1777'));

const longOut = outputGuard('আমি একটু ভাবি '.repeat(80));
check('দীর্ঘ উত্তর কেটেছে', longOut.length <= 700, `${longOut.length} অক্ষর`);

const plain = outputGuard('সাধারণ উত্তর, কোনো লিংক নেই।');
check('সাধারণ উত্তর অক্ষত', plain === 'সাধারণ উত্তর, কোনো লিংক নেই।');

const moneyOut = outputGuard('ভিসার খরচ প্রায় 200-400 ডলার এবং ভর্তি ফি 50000 টাকা লাগবে।');
check('বানানো খরচের অঙ্ক কেটেছে', !moneyOut.includes('200') && !moneyOut.includes('50000'), moneyOut.slice(0, 60));

const money2 = outputGuard('IELTS 6.5 থাকলে ভালো, ফি 300 ডলার।');
check('আরেকটা উদ্ভাবিত অঙ্ক কেটেছে', !money2.includes('300 ডলার'), money2.slice(0, 60));

console.log('\n🚦 ৪. স্প্যাম নিয়ন্ত্রণ\n');
let limitedAt = 0;
for (let i = 1; i <= 12; i++) {
  if (isRateLimited('PSID_TEST')) {
    limitedAt = i;
    break;
  }
}
check('৮টার পর রোধ', limitedAt === 9 || limitedAt > 8, `${limitedAt} নম্বরে বন্ধ`);
check('অন্য ইউজার অক্ষত', isRateLimited('OTHER_USER') === false);

console.log(`\n${'═'.repeat(50)}`);
console.log(`📊 ফলাফল: ${pass} পাস / ${fail} ফেইল\n`);
process.exit(fail ? 1 : 0);
