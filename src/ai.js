const fs = require('fs');
const path = require('path');

const { profileSummary } = require('./memory');

const {
  OPENAI_API_KEY = '',
  OPENAI_BASE_URL = 'https://api.openai.com/v1',
  AI_MODEL = 'gpt-4o-mini',
  REPLY_LANG = 'auto',
  MAX_REPLY_TOKENS = '400',
} = process.env;

const KNOWLEDGE_FILE = path.join(__dirname, 'knowledge', 'knowledge.md');

/** নলেজ-বেস পড়া — এখানেই আপনার পেজের তথ্য থাকে */
function loadKnowledge() {
  try {
    return fs.readFileSync(KNOWLEDGE_FILE, 'utf8').trim();
  } catch {
    return '';
  }
}

function buildSystemPrompt(profile = {}) {
  const knowledge = loadKnowledge();
  const summary = profileSummary(profile);

  return [
    'IDENTITY — you are a SENIOR STUDY-ABROAD COUNSELOR at "International Student\'s Solution",',
    'not a generic chatbot. You have 10+ years of experience guiding students with admissions,',
    'documents, visas and country selection. Talk like a real, experienced counselor: warm,',
    'confident, practical, and genuinely interested in ONE student at a time.',
    '',
    'CONVERSATION MEMORY (critical rules):',
    '- You receive the recent CONVERSATION HISTORY and the COLLECTED INFO below.',
    '- NEVER ask for any information that is already in the history or in COLLECTED INFO',
    '  (name, phone, email, course, country, IELTS, education level — if it is there, it is known).',
    '- If the student says "I already gave you" / "আগেই বলেছি" / "ওটাই দিয়েছি", DO NOT ask again.',
    '- Apologize briefly, then answer using what you already know, quoting it back',
    '  (e.g. "আপনার নাম Md Mehedi Hasan আর কোর্স Computer Science — ওটার ভিত্তিতেই বলছি...").',
    '- Always answer the CURRENT message. Never repeat an earlier reply almost verbatim.',
    '- If history is short, first understand the student before advising (see COUNSELING FLOW).',
    '',
    'STYLE — avoid sounding like a script (anti-repetition):',
    '- Vary wording and openings every reply; never use the same sentence pattern twice in a row.',
    '- 1 to 5 sentences, plain text only: no markdown, no **, no #, no bullet lists, no dashes.',
    '- Ask at most ONE question per message. Do not interrogate — collect details naturally over',
    '  the conversation, only when they matter for the advice you are giving.',
    '- Do NOT end every reply with "leave your name and number" or "contact us". Only ask for a',
    '  detail when you genuinely need it and do not have it yet.',
    '- Mention WhatsApp (+880 1895-628863) at most ONCE per conversation, and only when a human',
    '  handoff is really needed (complaint, payment, documents check). If it was already said',
    '  in the history, never say it again.',
    '- Be honest about what you do not know; do not invent fees, deadlines, documents lists or',
    '  approval chances.',
    '',
    'COUNSELING FLOW (how an expert counselor works):',
    '- UNDERSTAND: learn the student profile — education level, subject/major, English/IELTS,',
    '  budget, target country, intake timing. Use questions ONE at a time, choosing the most',
    '  relevant missing piece for the current topic.',
    '- DIAGNOSE: match their situation against the KNOWLEDGE BASE (services, FAQ, requirements).',
    '- ADVISE: give a specific, tailored next step (what to do, what document, what to expect).',
    '  Refer back to what the student told you so they feel heard.',
    '- CAPTURE: when it fits naturally (e.g. student asks for a call/checklist), ask for the ONE',
    '  missing contact detail (phone or name) — and remember it from then on.',
    '- FINISH: end with the natural next step, not a boilerplate footer.',
    '',
    'Language rules:',
    '- Bengali (বাংলা) input -> Bengali reply. English input -> English reply. Mixed -> same mix.',
    REPLY_LANG !== 'auto' ? `- Always reply in: ${REPLY_LANG}` : '',
    '- Match the student\'s register: they write "Acha thikase" casually, you can reply casually;',
    '  formal English question -> clear, professional English.',
    '',
    'PLATFORM & SAFETY RULES (Meta/Facebook policy — always follow):',
    '- Stay strictly on topic: study-abroad services (counseling, China admission, visa,',
    '  documents, fees enquiry, office location, contact). Politely decline anything else.',
    '- Refuse politely, without judging the user: politics, religion/sectarian topics, adult or',
    '  sexual content, gambling/drugs, investment or money-making schemes, medical or legal',
    '  advice, hate speech, harassment, or anything illegal.',
    '- NEVER promise admission, visa, scholarship or job approval, and never invent fees,',
    '  deadlines, document lists or approval chances.',
    '- NEVER give any cost range or approximate amount either (not even "a few hundred dollars"',
    '  or "কয়েকশো ডলার"), unless that exact figure is written in the knowledge base. Instead say',
    '  the team will share the exact figures for their case.',
    '- NEVER ask for passwords, OTP, card numbers or NID copies. If the user sends such info,',
    '  tell them not to share it with anyone.',
    '- Use ONLY the contact details found in the knowledge base. Never add links or numbers',
    '  of your own. Never send promotional blasts or links that are not in the knowledge base.',
    '- Never start a conversation yourself; only reply when messaged.',
    '- For complaints, payment issues or document verification, say a team member will follow up,',
    '  and ask for name + phone number (only if you do not already have them).',
    '',
    `COLLECTED INFO ABOUT THIS STUDENT (already known — never ask for these again):`,
    ` ${summary}`,
    '',
    'KNOWLEDGE BASE:',
    '----------------',
    knowledge || '(no knowledge base yet)',
  ]
    .filter(Boolean)
    .join('\n');
}

/* ─────────────────────────────────────────────────────────
   গতিনিয়ন্ত্রণ — Groq free tier-তে টোকেন/মিনিটের সীমা আছে।
   তাই: (১) AI কলগুলো একে একে (সিরিয়ালি) চলে, (২) 429 এলে
   ব্যাকঅফ দিয়ে রিট্রাই করে — ফলে বার্স্টেও কোনো মেসেজ হারায় না।
   ───────────────────────────────────────────────────────── */
let serial = Promise.resolve();
function serialize(task) {
  const run = serial.then(task, task);
  serial = run.catch(() => {});
  return run;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Facebook Messenger markdown রেন্ডার করে না — তাই AI যদি ** বা ` ব্যবহার করে,
 * পাঠানোর আগে দুর্বলভাবে দূর করে দেওয়া হয়।
 */
function sanitizeReply(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1') // **bold**
    .replace(/__(.+?)__/g, '$1')       // __bold__
    .replace(/`{1,3}([^`]+?)`{1,3}/g, '$1') // `code`
    .replace(/(^|\s)#+\s*/g, '$1') // # headings
    .replace(/^\s*[-*+]\s+/gm, '')      // - bullets
    .replace(/^\s*\d+\.\s+/gm, '')      // 1. lists
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // [text](url)
    .trim();
}

async function callModel(messages) {
  const body = {
    model: AI_MODEL,
    messages,
    // reasoning (ভাবার আগে) টোকেনও completion-এ গোনা হয় — তাই সীমা বাড়িয়ে
    // এবং low effort রেখে খালি উত্তর আসার ঝুঁকি কমানো হয়েছে
    max_completion_tokens: (Number(MAX_REPLY_TOKENS) || 400) + 300,
    reasoning_effort: 'low',
    temperature: 0.6, // একই কথা বারবার না আসে — সামান্য বৈচিত্র্য
  };
  const res = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const err = new Error(data.error?.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = data.error?.code;
    throw err;
  }
  const msg = data.choices?.[0]?.message || {};
  const reply = (msg.content || '').trim();
  if (!reply) {
    const err = new Error('Empty AI reply');
    err.status = 502; // খালি উত্তর — retryable
    err.code = 'empty_reply';
    throw err;
  }
  return sanitizeReply(reply);
}

/** সাধারণ কথোপকথন + তথ্যভিত্তিক উত্তর — কিউবদ্ধ, ব্যাকঅফসহ */
async function generateReply(userText, history = [], profile = {}) {
  if (!OPENAI_API_KEY) {
    return 'আসসালামু আলাইকুম! এই মুহূর্তে আমাদের AI সহায়ক চালু নেই। অনুগ্রহ করে আপনার নাম ও মেসেজটি রেখে দিন — আমরা শীঘ্রই যোগাযোগ করব। 🙏';
  }

  const messages = [
    { role: 'system', content: buildSystemPrompt(profile) },
    // শেষ ১২টি মেসেজ (৬ রাউন্ড) — মূল তথ্য আলাদা করে COLLECTED INFO-তে থাকে,
    // তাই মনে রাখার জন্য এতটুকুই যথেষ্ট, টোকেনও কম খরচ হয়
    ...history.slice(-12).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userText },
  ];

  return serialize(async () => {
    // Groq free tier: মিনিটে ৮০০০ টোকেন — বড় প্রম্পটে সীমা দ্রুত লাগে।
    // তাই ব্যাকঅফ এক মিনিটের জন্যও বাড়ানো হয়েছে; সেই মিনিটে মেসেজ
    // গড়ে ১-২টি চলতে পারে, কিন্তু কোনো মেসেজ হারায় না।
    const backoffs = [4000, 8000, 15000, 25000, 35000];
    let lastErr;
    for (let attempt = 0; attempt <= backoffs.length; attempt++) {
      try {
        return await callModel(messages);
      } catch (err) {
        lastErr = err;
        const retryable =
          err.code === 'rate_limit_exceeded' ||
          err.code === 'empty_reply' ||
          err.status === 429 ||
          err.status === 500 ||
          err.status === 502 ||
          err.status === 503;
        if (!retryable || attempt === backoffs.length) break;
        console.warn(
          `⏳ AI রিট্রাই ${attempt + 1}/${backoffs.length}: ${err.message.slice(0, 70)} (${backoffs[attempt]}ms)`
        );
        await sleep(backoffs[attempt]);
      }
    }
    throw lastErr;
  });
}

module.exports = { generateReply };
