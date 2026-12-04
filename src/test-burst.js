/**
 * Burst test — একসাথে ৬টা রিকোয়েস্ট পাঠিয়ে কোন মডেল rate limit-এ আটকে না আটকে
 *   node src/test-burst.js
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const KEY = process.env.OPENAI_API_KEY;
const BASE = process.env.OPENAI_BASE_URL || 'https://api.groq.com/openai/v1';
const kb = fs.readFileSync(path.join(__dirname, 'knowledge', 'knowledge.md'), 'utf8');

const system = `You are a customer-support assistant of a Facebook Page.
Answer ONLY based on this knowledge base. Short 1-4 sentences. Same language as user.
Never invent prices.

KNOWLEDGE BASE:
---
${kb}`;

const questions = [
  'What services do you offer?',
  'খরচ কত?',
  'Do you help with visa?',
  'Where is your office?',
  'ভিসা কীভাবে হবে?',
  'How can I contact you?',
];

async function one(model, q) {
  try {
    const r = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: q },
        ],
        max_tokens: 250,
      }),
    });
    const d = await r.json();
    return { ok: r.ok, err: d.error?.code || d.error?.message?.slice(0, 90) };
  } catch (e) {
    return { ok: false, err: String(e).slice(0, 90) };
  }
}

(async () => {
  const models = process.argv[2] ? [process.argv[2]] : ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
  for (const m of models) {
    const results = await Promise.all(questions.map((q) => one(m, q)));
    const ok = results.filter((r) => r.ok).length;
    const errs = results.filter((r) => !r.ok).map((r) => r.err);
    console.log(`${ok === results.length ? '✅' : '⚠️ '} ${m}: ${ok}/${results.length} সফল`);
    if (errs.length) console.log(`    error: ${[...new Set(errs)].join(' | ')}`);
    await new Promise((r) => setTimeout(r, 3000)); // মডেলের জন্য বিরতি
  }
})();
