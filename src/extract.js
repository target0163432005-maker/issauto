/**
 * ছাত্রছাত্রীর মেসেজ থেকে পরিচয়-তথ্য বের করা (regex — অতিরিক্ত AI কল লাগে না)
 * যা বের হয় সেটা memory.profile-এ যোগ হয়, পরে AI আবার চাই না,
 * আর Google Sheet-এ লিড হিসেবে জমা হয়।
 */

const COURSES = [
  ['mbbs', 'MBBS'],
  ['mba', 'MBA'],
  ['bba', 'BBA'],
  ['bsc', 'BSc'],
  ['msc', 'MSc'],
  ['phd', 'PhD'],
  ['diploma', 'Diploma'],
  ['international trade', 'International Trade'],
  ['intl trade', 'International Trade'],
  ['computer science', 'Computer Science'],
  ['cse', 'CSE'],
  ['computer engineering', 'Computer Engineering'],
  ['engineering', 'Engineering'],
  ['business', 'Business'],
  ['management', 'Management'],
  ['economics', 'Economics'],
  ['civil engineering', 'Civil Engineering'],
  ['textile', 'Textile'],
  ['nursing', 'Nursing'],
  ['pharmacy', 'Pharmacy'],
  ['architecture', 'Architecture'],
  ['law', 'Law'],
  ['hotel management', 'Hotel Management'],
  ['agriculture', 'Agriculture'],
  ['data science', 'Data Science'],
  ['ai', 'Artificial Intelligence'],
  ['english', 'English course'],
  [' nursing', 'Nursing'],
];

const COUNTRIES = [
  ['চীন|china', 'China'],
  ['ইংল্যান্ড|যুক্তরাজ্য|united kingdom|\buk\b|britain|london', 'UK'],
  ['কানাডা|canada', 'Canada'],
  ['অস্ট্রেলিয়া|australia', 'Australia'],
  ['মার্কিন|যুক্তরাষ্ট্র|united states|\busa\b|\bus\b|america', 'USA'],
  ['জার্মানি|germany', 'Germany'],
  ['ফ্রান্স|france', 'France'],
  ['ইতালি|italy', 'Italy'],
  ['রাশিয়া|russia', 'Russia'],
  ['দক্ষিণ কোরিয়া|south korea|korea', 'South Korea'],
  ['জাপান|japan', 'Japan'],
  ['মালয়েশিয়া|malaysia', 'Malaysia'],
  ['সিঙ্গাপুর|singapore', 'Singapore'],
  ['দুবাই|uae|dubai|সংযুক্ত আরব', 'UAE'],
  ['তুরস্ক|turkey|türkiye', 'Turkey'],
  ['ইন্দোনেশিয়া|indonesia', 'Indonesia'],
  ['সৌদি আরব|saudi', 'Saudi Arabia'],
  ['নিউজিল্যান্ড|new zealand', 'New Zealand'],
];

const LEVELS = [
  ['এইচএসসি|hsc', 'HSC'],
  ['এসএসসি|ssc', 'SSC'],
  ['নাইন্থ|9th|নবম', 'Class 9'],
  ['টেন|10th|দশম', 'Class 10'],
  ['মাস্টার্স|মাস্টার্স|masters|msc|m\.?sc', 'Masters'],
  ['ব্যাচেলর|bachelor|স্নাতক|bsc|b\.?sc|bba|ba degree', 'Bachelor'],
  ['পিএইচডি|phd', 'PhD'],
  ['ডিপ্লোমা|diploma', 'Diploma'],
  ['mbbs|এমবিবিএস|মেডিকেল', 'MBBS'],
];

const RE_PHONE = /(?:\+\s?880|0)?[\s-]?1[3-9](?:[\s-]?\d){8,9}/;
const RE_EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const RE_NAME =
  /(?:আমার নাম|amar\s+nam|amr\s+nam|my\s+name\s+is|my\s+name|name\s+is|naam)\s+(.+)/i;
const RE_IELTS = /ielts[^\d]{0,15}(\d(?:\.\d)?)|band[^\d]{0,5}(\d(?:\.\d)?)|(\d(?:\.\d)?)\s*(?:in\s*)?ielts/i;

// নামের পরে এলে নাম বলে ধরা উচিত না এমন শব্দ (নাম কাটা এড়াতে)
const NAME_STOP = new Set([
  'আমি', 'আমার', 'আর', 'এ', 'এই', 'ও', 'সে', 'আপনি', 'চাই', 'পড়তে', 'পরতে', 'জানতে',
  'ami', 'am', 'i', 'my', 'me', 'is', 'the', 'want', 'to', 'for', 'and', 'or', 'in',
  'e', 'te', 'er', 'ar', 'chai', 'porte', 'porchi', 'se', 'apni', 'korte', 'hobe',
  'study', 'want', 'my', 'name',
]);

function titleCase(s) {
  return s
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w.length > 1 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/**
 * মেসেজ থেকে নতুন তথ্য বের করে।
 * ফেরত: patch object (শুধু যেসব ফিল্ড নতুনভাবে পাওয়া গেছে)
 */
function extractProfile(text) {
  const patch = {};
  if (typeof text !== 'string' || !text.trim()) return patch;
  const t = text.toLowerCase();

  // ফোন
  const ph = text.match(RE_PHONE);
  if (ph) {
    let n = ph[0].replace(/[^\d]/g, '');
    if (/^01\d{9}$/.test(n)) n = '88' + n;
    if (n.length >= 11 && n.length <= 14) patch.phone = n;
  }

  // ইমেইল
  const em = text.match(RE_EMAIL);
  if (em) patch.email = em[0].toLowerCase();

  // নাম
  const nm = text.match(RE_NAME);
  if (nm) {
    const words = nm[1]
      .replace(/[.,!?।]+/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const taken = [];
    for (const w of words) {
      if (taken.length >= 5) break;
      if (NAME_STOP.has(w.toLowerCase())) break; // বাঁধাই সরিয়ে নাম শেষ
      if (w.length > 20) break;
      taken.push(w);
    }
    const name = titleCase(taken.join(' '));
    if (name && name.split(' ').length >= 1 && name.length >= 3 &&
        !/^(china|uk|usa|mbbs|bba|hello|hi)$/i.test(name)) {
      patch.name = name;
    }
  }

  // কোর্স/প্রোগ্রাম
  for (const [pat, label] of COURSES) {
    if (new RegExp(`(^|[^a-z])${pat}([^a-z]|$)`, 'i').test(t)) {
      patch.course = label;
      break;
    }
  }

  // দেশ
  for (const [pat, label] of COUNTRIES) {
    if (new RegExp(`(^|[^\\u0980-\\u09FFa-z])(${pat})`, 'i').test(t)) {
      patch.country = label;
      break;
    }
  }

  // শিক্ষাগত স্তর
  for (const [pat, label] of LEVELS) {
    if (new RegExp(`(^|[^a-z])(${pat})([^a-z]|$)`, 'i').test(t)) {
      patch.level = label;
      break;
    }
  }

  // IELTS স্কোর
  const ielts = t.match(RE_IELTS);
  if (ielts) {
    const score = ielts[1] || ielts[2] || ielts[3];
    if (score && Number(score) <= 9) patch.ielts = `IELTS ${score}`;
  }

  return patch;
}

module.exports = { extractProfile };
