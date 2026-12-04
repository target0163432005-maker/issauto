/**
 * কোন AI মডেলটা আপনার Groq free tier-এ সবচেয়ে ভালো চলে — সেটা যাচাই
 *   node src/test-models.js
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const KEY = process.env.OPENAI_API_KEY;
const BASE = process.env.OPENAI_BASE_URL || 'https://api.groq.com/openai/v1';
const kb = fs.readFileSync(path.join(__dirname, 'knowledge', 'knowledge.md'), 'utf8');

const system = `You are the official customer-support assistant of a Facebook Page.
Answer ONLY based on the KNOWLEDGE BASE below. If not there, politely ask the user
to leave name, phone and program in the inbox.
Reply in the SAME language the user writes in (Bengali -> Bengali, English -> English).
Short friendly 1-4 sentences, plain text. Never invent prices or guarantees.

KNOWLEDGE BASE:
---
${kb}`;

const question = 'Do you help with visa application? What documents do I need?';

async function test(model) {
  const t0 = Date.now();
  try {
    const r = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: question },
        ],
        max_tokens: 300,
        temperature: 0.4,
      }),
    });
    const d = await r.json();
    return {
      model,
      ms: Date.now() - t0,
      ok: r.ok,
      prompt: d.usage?.prompt_tokens,
      completion: d.usage?.completion_tokens,
      reply: (d.choices?.[0]?.message?.content || '').trim().slice(0, 400),
      err: d.error?.message,
    };
  } catch (e) {
    return { model, err: String(e) };
  }
}

(async () => {
  console.log(`📏 নলেজ বেসের আকার: ${system.length} অক্ষর (~${Math.round(system.length / 4)} টোকেন)\n`);
  const models = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
  for (const m of models) {
    const r = await test(m);
    console.log(`━━━ ${m} ━━━`);
    if (r.ok) {
      console.log(`  ✅ ${r.ms}ms | prompt=${r.prompt} completion=${r.completion}`);
      console.log(`  ${r.reply.replace(/\n/g, '\n  ')}\n`);
    } else {
      console.log(`  ❌ ${r.err}\n`);
    }
  }
})();
