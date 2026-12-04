/**
 * মেমরি + কাউন্সেলর আচরণ পরীক্ষা (সরাসরি AI — সার্ভার/মেসেঞ্জার লাগে না)
 *
 *   node src/test-memory.js
 *
 * যা যাচাই করে:
 *   ১. নাম-কোর্স দেওয়ার পর AI আবার নাম চাইবে না
 *   ২. "আগেই বলেছি" বললে AI মনে করিয়ে দেবে, আবার চাইবে না
 *   ৩. প্রতিবার একই বাক্য ব্যবহার করে না (পুনরাবৃত্তি নেই)
 *   ৪. WhatsApp নম্বর বারবার ধাক্কা দেবে না
 */
require('dotenv').config();
const { generateReply } = require('./ai');
const { getSession, addMessage, updateProfile, profileSummary } = require('./memory');
const { extractProfile } = require('./extract');

const PSID = 'TEST_MEMORY_' + Date.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`  ✅ ${name}${extra ? ' — ' + extra : ''}`); }
  else { fail++; console.log(`  ❌ ${name}${extra ? ' — ' + extra : ''}`); }
}

/** bot.js-এর মতোই: মেমরি + এক্সট্র্যাক্ট + AI */
async function chat(text) {
  const s = getSession(PSID);
  const history = s.history.slice();
  addMessage(PSID, 'user', text);
  const patch = extractProfile(text);
  if (Object.keys(patch).length) updateProfile(PSID, patch);
  const reply = await generateReply(text, history, s.profile);
  addMessage(PSID, 'assistant', reply);
  return reply;
}

function mentionsName(r) {
  const n = getSession(PSID).profile.name;
  if (!n) return false;
  return r.toLowerCase().includes(n.split(' ')[0].toLowerCase());
}
function asksForName(r) {
  return /(আপনার (পূর্ণ )?নাম (কী|কি|টা|দিন|লিখুন|বলুন)|আমার নাম জানান|আপনার নাম\s*\?|your (full )?name\s*(\?|:)|please (share|send|provide) your (full )?name)/i.test(r);
}
function asksForPhone(r) {
  return /(মোবাইল নম্বর|ফোন নম্বর|phone number|mobile number|contact number)/i.test(r);
}

(async () => {
  console.log('\n🧠 মেমরি ও কাউন্সেলিং টেস্ট\n');

  // ১. পরিচয় দিলে
  console.log('১. পরিচয় দেওয়ার পর আবার নাম চাইবে না');
  const r1 = await chat('হাই, আমার নাম md mehedi hasan, আমি china te computer science e porte chai');
  await sleep(12000);
  const prof = getSession(PSID).profile;
  console.log('   📝 মনে রেখেছে:', profileSummary(prof));
  check('নাম মনে রাখা হয়েছে', prof.name === 'Md Mehedi Hasan', prof.name);
  check('কোর্স মনে রাখা হয়েছে', prof.course === 'Computer Science', prof.course);
  check('দেশ মনে রাখা হয়েছে', prof.country === 'China', prof.country);

  // ২. আবার জিজ্ঞেস করলে?
  console.log('\n২. "আগেই বলেছি" — AI উত্তর');
  const r2 = await chat('ওকে, তাইলে কী কী ডকুমেন্ট লাগবে? আমি তো আগেই আমার নাম আর নম্বর দিয়েছি');
  await sleep(12000);
  console.log('   🤖', r2);
  check('নাম আবার চায়নি', !asksForName(r2) || mentionsName(r2), 'চাইছে বলে মনে হয়');
  const uses =
    mentionsName(r2) ||
    (prof.course && r2.toLowerCase().includes(prof.course.split(' ')[0].toLowerCase())) ||
    (prof.country && r2.toLowerCase().includes(prof.country.toLowerCase())) ||
    /মনে|আপনি বলেছেন|already|you (told|shared)/i.test(r2);
  check('আগের তথ্য ব্যবহার করেছে (কোর্স/দেশ/নাম)', uses);

  // ৩. পুনরাবৃত্তি — একই প্রশ্ন দুইবার
  console.log('\n৩. বারবার একই প্রশ্নের উত্তর একরকম হয় না');
  const a = await chat('ভিসার খরচ কত আসবে?');
  await sleep(15000);
  const b = await chat('আবার বলো ভিসার খরচ কত?');
  await sleep(800);
  console.log('   🤖 ১:', a);
  console.log('   🤖 ২:', b);
  const similar = a.replace(/\s+/g, ' ').trim().toLowerCase() ===
                  b.replace(/\s+/g, ' ').trim().toLowerCase();
  check('দুই উত্তর হুবহু এক নয়', !similar);
  check('WhatsApp বারবার ধাক্কা দেয়নি',
    (a.match(/1895/g) || []).length + (b.match(/1895/g) || []).length <= 1,
    `উল্লেখ ${((a.match(/1895/g) || []).length + (b.match(/1895/g) || []).length)}বার`);

  // ৪. ফোন নম্বর ধরা পড়েছে
  console.log('\n৪. ফোন নম্বর মনে রাখা');
  await sleep(12000);
  await chat('আমার নম্বর 01603837489');
  await sleep(300);
  const p2 = getSession(PSID).profile;
  check('ফোন সংরক্ষিত', p2.phone === '8801603837489', p2.phone);

  console.log(`\n${'═'.repeat(50)}`);
  console.log(`📊 ফলাফল: ${pass} পাস / ${fail} ফেইল`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
