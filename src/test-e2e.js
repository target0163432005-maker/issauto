/**
 * পুরো বটের অটোমেটেড টেস্ট — সার্ভার চালু থাকা অবস্থায় চালান:
 *
 *   node src/index.js        (একটা উইন্ডোতে)
 *   node src/test-e2e.js     (অন্য উইন্ডোতে)
 *
 * যা যা যাচাই করে:
 *   ১. হোম পেজ
 *   ২. Webhook ভেরিফিকেশন (সঠিক ও ভুল টোকেন)
 *   ৩. Signature যাচাই (সঠিক ও জাল সই)
 *   ৪. মেসেজ প্রসেসিং (AI রিপ্লাঈ) — বাংলা, ইংরেজি, জেনারেল
 *   ৫. Postback (Get Started বাটন)
 *   ৬. ছবি/অ্যাটাচমেন্ট
 */
require('dotenv').config();
const crypto = require('crypto');

const BASE = process.env.TEST_URL || 'http://localhost:3000';
const VERIFY = process.env.VERIFY_TOKEN || 'issauto_secret_123';
const APP_SECRET = process.env.APP_SECRET || '';

let pass = 0;
let fail = 0;

function check(name, ok, extra = '') {
  if (ok) {
    pass++;
    console.log(`  ✅ ${name}${extra ? ' — ' + extra : ''}`);
  } else {
    fail++;
    console.log(`  ❌ ${name}${extra ? ' — ' + extra : ''}`);
  }
}

async function getText(path) {
  const r = await fetch(BASE + path);
  return { status: r.status, body: await r.text() };
}

async function post(path, body, headers = {}) {
  const r = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  return { status: r.status, body: await r.text() };
}

function sign(buf) {
  return 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(buf).digest('hex');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function messageEvent(text) {
  return {
    object: 'page',
    entry: [{ id: 'PAGE', messaging: [{ sender: { id: 'TESTUSER123' }, message: { mid: 'm.1', text } }] }],
  };
}

(async () => {
  console.log(`\n🧪 টেস্ট শুরু — ${BASE}\n`);

  // ১. হোম
  console.log('১. সার্ভার লাইভ আছে কিনা');
  try {
    const h = await getText('/');
    check('GET /', h.status === 200 && h.body.includes('running'), `status=${h.status}`);
  } catch (e) {
    check('GET /', false, 'সার্ভার বন্ধ আছে — আগে node src/index.js চালান');
    console.log(`\n⛔ সার্ভার পাওয়া যায়নি। টেস্ট বন্ধ।`);
    process.exit(1);
  }

  // ২. Webhook ভেরিফিকেশন
  console.log('\n২. Facebook Webhook ভেরিফিকেশন');
  const okv = await getText(`/webhook?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=abc123`);
  check('সঠিক VERIFY_TOKEN গ্রহণ', okv.status === 200 && okv.body.includes('abc123'), `status=${okv.status}`);

  const badv = await getText(`/webhook?hub.mode=subscribe&hub.verify_token=wrong_token&hub.challenge=abc123`);
  check('ভুল VERIFY_TOKEN প্রত্যাখ্যাত', badv.status === 403, `status=${badv.status}`);

  // ৩. Signature যাচাই
  console.log('\n৩. নিরাপত্তা (App Secret signature)');
  const evt = messageEvent('test');
  const raw = JSON.stringify(evt);

  if (APP_SECRET && !APP_SECRET.startsWith('your_')) {
    const goodSig = sign(Buffer.from(raw));
    const r1 = await post('/webhook', evt, { 'X-Hub-Signature-256': goodSig });
    check('সঠিক signature গ্রহণ', r1.status === 200, `status=${r1.status}`);

    const r2 = await post('/webhook', evt, { 'X-Hub-Signature-256': 'sha256=' + 'f'.repeat(64) });
    check('জাল signature প্রত্যাখ্যাত', r2.status === 403, `status=${r2.status}`);
  } else {
    check('APP_SECRET সেট আছে', false, '.env এ APP_SECRET বসান');
  }

  // ৪. মেসেজ → AI রিপ্লাঈ
  console.log('\n৪. মেসেজ প্রসেসিং → AI রিপ্লাঈ');
  const tests = [
    ['বাংলা প্রশ্ন', 'আসসালামু আলাইকুম, আপনাদের সার্ভিস সম্পর্কে জানতে চাই।'],
    ['ইংরেজি প্রশ্ন', 'Do you deliver outside Dhaka?'],
    ['জেনারেল কথোপকথন', 'ধন্যবাদ ভাই'],
  ];
  for (const [label, text] of tests) {
    const body = JSON.stringify(messageEvent(text));
    const sig = sign(Buffer.from(body));
    const r = await fetch(BASE + '/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig },
      body,
    });
    check(`প্রেরণ → ${label}`, r.status === 200, `status=${r.status}`);
    await sleep(6000); // AI উত্তর ফেলার জন্য সময়
  }

  // ৫. Postback
  console.log('\n৫. Postback (Get Started বাটন)');
  const pb = {
    object: 'page',
    entry: [{ id: 'PAGE', messaging: [{ sender: { id: 'TESTUSER123' }, postback: { payload: 'GET_STARTED' } }] }],
  };
  const pbBody = JSON.stringify(pb);
  const r5 = await fetch(BASE + '/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(Buffer.from(pbBody)) },
    body: pbBody,
  });
  check('Postback গ্রহণ', r5.status === 200, `status=${r5.status}`);
  await sleep(1500);

  // ৬. অ্যাটাচমেন্ট
  console.log('\n৬. ছবি/অ্যাটাচমেন্ট (এরর হ্যান্ডেলিং)');
  const at = {
    object: 'page',
    entry: [{ id: 'PAGE', messaging: [{ sender: { id: 'TESTUSER123' }, message: { mid: 'm.2', attachments: [{ type: 'image' }] } }] }],
  };
  const atBody = JSON.stringify(at);
  const r6 = await fetch(BASE + '/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(Buffer.from(atBody)) },
    body: atBody,
  });
  check('অ্যাটাচমেন্ট গ্রহণ', r6.status === 200, `status=${r6.status}`);
  await sleep(1500);

  console.log(`\n${'═'.repeat(50)}`);
  console.log(`📊 ফলাফল: ${pass} পাস / ${fail} ফেইল (মোট ${pass + fail})`);
  console.log(`🤖 উত্তরগুলো সার্ভার উইন্ডোতে "🤖 উত্তর" দিয়ে দেখুন`);
  console.log(`   (Graph API "invalid PSID" এরর স্বাভাবিক — কারণ টেস্ট ইউজার ভুয়া)\n`);
  process.exit(fail ? 1 : 0);
})();
