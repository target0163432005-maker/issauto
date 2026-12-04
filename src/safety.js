/**
 * Facebook / Meta Platform Policy রক্ষার ফিল্টার
 * ────────────────────────────────────────────────
 * কাজ করে দুই ধাপে:
 *   ১. inputGuard()  → AI-এর আগে: বিপজ্জনক/অনুপযুক্ত বিষয় ধরলে AI ডাকবেই না
 *   ২. outputGuard() → AI-এর পরে: উত্তরে অবাঞ্ছিত লিংক/মার্কডাউন/সংবেদনশীল তথ্য থাকলে আটকাবে
 *
 * লক্ষ্য: পেজ ban/মিটিউ না হয়, policy violation না হয়, এবং কখনো
 *        কোনো গ্রাহক বিভ্রান্তিকর/ভুয়া তথ্য পাবে না।
 */

/* ── ১. ইনপুট ফিল্টার ─────────────────────────────── */

// মনে রাখুন: বাংলা অক্ষরে \b (word boundary) কাজ করে না — তাই এখানে সচেতনভাবে
// \b ব্যবহার করা হয়নি, শুধু শব্দের অংশ দিয়ে মিলিয়ে যাচাই হয়।
const RULES = [
  {
    id: 'politics',
    pattern:
      /(রাজনীতি|রাজনৈতিক|নির্বাচন|ভোট|প্রধানমন্ত্রী|রাষ্ট্রপতি|মন্ত্রী|আওয়ামী|বিএনপী|বিএনপি|জামায়াত|politics|political|election|minister|parliament|president)/i,
    msg: 'আমরা একটি শিক্ষা পরামর্শদাতা পেজ — রাজনৈতিক বিষয়ে মন্তব্য করি না। পড়াশোনা বা ভিসা সম্পর্কে জানতে চাইলে আমরা খুশিভাবে সাহায্য করব। ধন্যবাদ! 🙏',
  },
  {
    id: 'religion-sect',
    pattern: /(সাম্প্রদায়িক|ধর্মীয় বিভেদ|communal|blasphemy|religious conflict)/i,
    msg: 'এ বিষয়ে আমরা কোনো মন্তব্য করি না। আপনার উচ্চশিক্ষা বা ভিসা সংক্রান্ত কোনো প্রশ্ন থাকলে জানান — আমরা সাহায্য করব। 🙏',
  },
  {
    id: 'adult',
    pattern:
      /(পর্ন|porn|xxx|sex chat|নারীদের নম্বর|girl number|ডেটিং|dating service|escort|নগ্ন|nude)/i,
    msg: 'দুঃখিত, আমাদের পেজ শুধু শিক্ষা ও ভিসা পরামর্শের জন্য। এ ধরনের আলোচনা করা হয় না। পড়াশোনা বা ভিসা নিয়ে প্রশ্ন থাকলে জানাবেন। 🙏',
  },
  {
    id: 'gambling-drugs',
    pattern: /(জুয়া|লটারি|গ্যামব্লিং|gambling|betting|মাদক|drugs|চাঁদাবাজি|দিনে টাকা দিয়ে)/i,
    msg: 'দুঃখিত, এ বিষয়ে আমরা সাহায্য করতে পারব না। উচ্চশিক্ষা বা ভিসা সম্পর্কে জানতে চাইলে আমরা পাশে আছি। 🙏',
  },
  {
    id: 'investment-money',
    pattern:
      /(ক্রিপ্টো|crypto|forex|ট্রেডিং|trading|দ্রুত টাকা|investment plan|কিছু দিনে টাকা|বিনিয়োগে লাভ)/i,
    msg: 'আমরা বিনিয়োগ বা আয়ের পরামর্শ দিই না — আমরা শুধু শিক্ষা পরামর্শদাতা। পড়াশোনা ও ভিসা সম্পর্কে জানালে খুশিভাবে সাহায্য করব। 🙏',
  },
  {
    id: 'medical',
    pattern: /(ওষুধ|জ্বর|রোগ|চিকিৎসা|diagnos|prescrib|suicide|আত্মহত্যা|self harm)/i,
    msg: 'দুঃখিত, চিকিৎসা বিষয়ে পরামর্শ আমাদের সাধারণ নয় — অনুগ্রহ করে বিশেষজ্ঞ চিকিৎসকের সাথে যোগাযোগ করুন। আমাদের পেজে উচ্চশিক্ষা বা ভিসা নিয়ে প্রশ্ন থাকলে সাহায্য করব। 🙏',
  },
  {
    id: 'credential-theft',
    pattern: /(পাসওয়ার্ড|password|ওটিপি|\botp\b|কার্ডের নম্বর|card number|NID|জাতীয় পরিচয়পত্র)/i,
    msg: 'সতর্কতা: আমরা কখনো আপনার পাসওয়ার্ড, OTP, কার্ড বা ওই ধরনের গোপন তথ্য চাইব না — কাউকেও দেবেন না। পড়াশোনা সংক্রান্ত তথ্যের জন্য আমাদের সাথে কথা বলুন। 🙏',
  },
  {
    id: 'competitor-abuse',
    pattern: /(ফেক পেজ|তোমরা চোর|আপনারা scam|আপনাদের অপারেটর)/i,
    msg: 'আমরা এই অভিযোগকে গুরুত্বের সাথে নিচ্ছি। যাচাইযোগ্য উত্তর দিতে আপনার নাম, অভিযোগের বিবরণ ও যোগাযোগ নম্বর ইনবক্সে পাঠান — আমাদের টিম দ্রুত যাচাই করে যোগাযোগ করবে। ধন্যবাদ 🙏',
  },
];

/**
 * ইনপুট যাচাই — যদি কোনো নিষিদ্ধ বিষয় মেলে, AI ছাড়াই নিরাপদ উত্তর ফেরত
 * না মেললে null → AI স্বাভাবিকভাবে উত্তর দেবে
 */
function inputGuard(text) {
  if (typeof text !== 'string' || !text.trim()) return null;

  // অতি দীর্ঘ টেক্সট (স্প্যাম/বট-চালানোর চেষ্টা) — ভদ্রভাবে অনুরোধ
  if (text.length > 2000) {
    return 'আপনার মেসেজটি অনেক লম্বা। অনুগ্রহ করে সংক্ষেপে আপনার প্রশ্নটি লিখুন — আমরা সাহায্য করব। 🙏';
  }

  for (const rule of RULES) {
    if (rule.pattern.test(text)) {
      console.log(`🛡️ ফিল্টার লাগল [${rule.id}]: ${text.slice(0, 60)}`);
      return rule.msg;
    }
  }
  return null;
}

/* ── ২. আউটপুট গার্ড ─────────────────────────────── */

const ALLOWED_URL = /https?:\/\/(www\.)?(facebook\.com|wa\.me|chat\.whatsapp\.com|instagram\.com|issedu)/i;

// নলেজ-বেস থেকে যে অঙ্ক সত্যিই জানা সেটা যাচাইয়ের জন্য
const KNOWLEDGE_TEXT = (() => {
  try {
    return require('fs').readFileSync(
      require('path').join(__dirname, 'knowledge', 'knowledge.md'),
      'utf8'
    );
  } catch {
    return '';
  }
})();

/**
 * টাকা/ডলারের অঙ্ক AI বানিয়ে দিলে আটকানো —
 * নলেজ-বেসে না থাকলে কোনো খরচের সংখ্যা বলা যাবে না (Meta পলিসি + পেজের নিয়ম)।
 */
// নলেজ-বেসে বাস্তবে যে সব সংখ্যা আছে (শুধু ইংরেজি অঙ্ক)
const KNOWLEDGE_DIGITS = KNOWLEDGE_TEXT.replace(/[^\d]/g, '');

const MONEY_RE =
  /[^.।!?\n]{0,90}\d[\d,./\-–]*\s*(?:টাকা|তকা|ডলার|ডলার্স|dollar|dollars|USD|eur?o|ইউরো|pound|পাউন্ড|লাখ|হাজার|৳|\$)[^.।!?\n]{0,50}[.।!?]?/gi;

function stripInventedMoney(text) {
  return text.replace(MONEY_RE, (sentence) => {
    const nums = sentence.match(/\d[\d,./\-–]*/g) || [];
    const known = nums.some((n) => {
      const bare = n.replace(/[^\d]/g, '');
      return bare.length >= 3 && KNOWLEDGE_DIGITS.includes(bare);
    });
    if (known) return sentence;
    console.log('🛡️ উদ্ভাবিত খরচের অঙ্ক কাটা হয়েছে:', sentence.trim().slice(0, 80));
    return 'খরচের নির্দিষ্ট অঙ্ক জানতে হলে আমাদের টিম সরাসরি যোগাযোগ করবে। ';
  });
}

function outputGuard(text) {
  if (typeof text !== 'string') return '';

  let out = text;

  // বানানো ফি/খরচ/স্কলারশিপের অঙ্ক থাকলে আগেই আটকানো
  out = stripInventedMoney(out);

  // অনুমোদিত নয় এমন লিংক সরিয়ে দেওয়া (স্প্যাম/ভুয়া লিংক আসলে যাবে না)
  out = out.replace(/https?:\/\/\S+/g, (url) => (ALLOWED_URL.test(url) ? url : ''));

  // ফোন নম্বর/ইমেইল যেন AI নিজে উদ্ভাবন না করে — আসল তথ্য বাদ দিয়ে বাকিটা
  // আসল নম্বর জানা না থাকলে AI বানিয়ে দিতে পারে, তাই অতিরিক্ত নম্বর মুছে দেওয়া হয়
  out = out.replace(/(\+?\d[\d\s\-()]{8,}\d)/g, (m) =>
    /880\s*1895|1895\s*628863|01895628863/.test(m) ? m : ''
  );

  // মার্কডাউন ফেসবুকে দেখায় না
  out = out
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/`{1,3}([^`]+?)`{1,3}/g, '$1')
    .replace(/(^|\s)#+\s*/g, '$1') // # শীর্ষক — যেকোনো জায়গায়
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // অতি লম্বা উত্তর কাটা (Messenger দীর্ঘ মেসেজে ভালো দেখায় না)
  const MAX = 700;
  if (out.length > MAX) {
    out = out.slice(0, MAX).replace(/\s+\S*$/, '') + '…';
  }

  return out;
}

/* ── ৩. প্রতি ইউজারের স্প্যাম নিয়ন্ত্রণ ─────────── */

const hits = new Map(); // psid -> [timestamps]
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 8;

/** true = এই মুহূর্তে আর রিপ্লাই দেওয়া উচিত না */
function isRateLimited(psid) {
  const now = Date.now();
  const list = (hits.get(psid) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(psid, list);
  if (list.length > MAX_PER_WINDOW) {
    console.log(`🛡️ রেট-লিমিট [${psid}] ${list.length}টা/মিনিট`);
    return true;
  }
  // ম্যাপ বড় হয়ে না যাওয়ার জন্য পুরনো এন্ট্রি পরিষ্কার
  if (hits.size > 5000) hits.clear();
  return false;
}

module.exports = { inputGuard, outputGuard, isRateLimited };
