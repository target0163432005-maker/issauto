/**
 * Webhook-এ একসাথে ৬টা মেসেজ ফেলে দেখুন — সবগুলোর AI উত্তর হয় কিনা।
 *   node src/index.js          (সার্ভার চালু থাকতে হবে)
 *   node src/test-burst-webhook.js
 */
require('dotenv').config();
const crypto = require('crypto');

const BASE = process.env.TEST_URL || 'http://localhost:3000';
const SECRET = process.env.APP_SECRET || '';

const questions = [
  'What services do you offer?',
  'খরচ কত?',
  'Do you help with visa?',
  'Where is your office?',
  'ভিসা কীভাবে হবে?',
  'How can I contact you?',
];

function send(text, i) {
  const body = JSON.stringify({
    object: 'page',
    entry: [{ id: 'PAGE', messaging: [{ sender: { id: 'BURST' + i }, message: { mid: 'm.' + i, text } }] }],
  });
  const sig = 'sha256=' + crypto.createHmac('sha256', SECRET).update(body).digest('hex');
  return fetch(BASE + '/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig },
    body,
  }).then((r) => ({ status: r.status, text }));
}

(async () => {
  console.log(`🚀 একসাথে ${questions.length}টা মেসেজ পাঠানো হচ্ছে...`);
  const results = await Promise.all(questions.map(send));
  results.forEach((r) => console.log(`  → ${r.status} ${r.text}`));
  console.log(`\n⏳ AI উত্তরগুলো তৈরি হতে ৩০-৪৫ সেকেন্ড লাগবে... সার্ভার লগে গুনুন।`);
  console.log(`   লগে "🤖 উত্তর" দিয়ে ${questions.length}টা থাকলেই সবকিছো ঠিকমতো কাজ করছে।\n`);
})();
