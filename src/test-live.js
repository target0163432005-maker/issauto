// লাইভ সার্ভারে নতুন বটের আচরণ যাচাই (নকল PSID — উত্তর মেসেঞ্জারে যাবে না, লগে দেখা যাবে)
require('dotenv').config();
const crypto = require('crypto');

const BASE = process.env.LIVE_URL || 'https://issauto.onrender.com';
const SECRET = process.env.APP_SECRET;

function sign(buf) {
  return 'sha256=' + crypto.createHmac('sha256', SECRET).update(buf).digest('hex');
}

async function send(psid, text) {
  const payload = JSON.stringify({
    object: 'page',
    entry: [{ id: '1140344155822836', messaging: [{ sender: { id: psid }, message: { mid: 'm.' + Date.now(), text } }] }],
  });
  const r = await fetch(BASE + '/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sign(Buffer.from(payload)) },
    body: payload,
  });
  return r.status;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const psid = '999000111222333';
  console.log('মেসেজ ১:', await send(psid, 'Amar nam Test User, ami china te computer science e porte chai'));
  await sleep(20000);
  console.log('মেসেজ ২:', await send(psid, 'Amar nam ki? amra age kotha bollam?'));
  console.log('এখন Render লগে "🤖 উত্তর [999000111222333]" দেখুন');
  process.exit(0);
})();
