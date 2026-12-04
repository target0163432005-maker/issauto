/**
 * প্রতি ছাত্রছাত্রীর (PSID) কথোপকথন-স্মৃতি ও পরিচয়-প্রোফাইল
 * ────────────────────────────────────────────────────────
 * • history  → শেষ ১৬টি মেসেজ (AI আগের কথা মনে রাখে)
 * • profile  → নাম, ফোন, ইমেইল, কোর্স, দেশ, IELTS ইত্যাদি
 *              (একবার জানা গেলে আবার চাওয়া হয় না)
 *
 * মেমরি ডিস্কেও সংরক্ষিত হয় (data/sessions.json) —
 * লোকালে রিস্টার্টেও তথ্য থাকে।
 */
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');

const MAX_HISTORY = 16; // মেসেজ (৮ রাউন্ড কথোপকথন)
const TTL_MS = 48 * 60 * 60 * 1000; // ৪৮ ঘণ্টা পর পুরনো সেশন মুছে যায়

/** psid -> { psid, history[], profile{}, updatedAt } */
const sessions = new Map();

/* ── ডিস্ক থেকে লোড / ডিস্কে সেভ (debounced) ─────────── */

function loadFromDisk() {
  try {
    const raw = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
    for (const s of Object.values(raw)) {
      if (s && s.psid && Date.now() - (s.updatedAt || 0) < TTL_MS) {
        sessions.set(s.psid, s);
      }
    }
    console.log(`🧠 মেমরি লোড: ${sessions.size}টি সেশন`);
  } catch {
    /* নতুন ইনস্টল — কিছু নেই */
  }
}

let saveTimer = null;
function saveToDisk() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const obj = {};
      for (const [psid, s] of sessions) obj[psid] = s;
      fs.writeFileSync(SESSIONS_FILE, JSON.stringify(obj));
    } catch (err) {
      console.warn('⚠️ মেমরি সেভ হয়নি:', err.message);
    }
  }, 2000);
}

loadFromDisk();

/* ── পাবলিক API ──────────────────────────────────────── */

const EMPTY_PROFILE = {
  name: '',
  phone: '',
  email: '',
  course: '',
  country: '',
  ielts: '',
  level: '', // SSC / HSC / Bachelor / Masters
  notes: '',
};

function getSession(psid) {
  let s = sessions.get(psid);
  if (!s) {
    s = { psid, history: [], profile: { ...EMPTY_PROFILE }, updatedAt: Date.now() };
    sessions.set(psid, s);
  }
  s.updatedAt = Date.now();
  // পুরনো সেশন পরিষ্কার (ম্যাপ বড় হয়ে যাওয়া রোধ)
  if (sessions.size > 5000) {
    const now = Date.now();
    for (const [k, v] of sessions) if (now - v.updatedAt > TTL_MS) sessions.delete(k);
  }
  saveToDisk();
  return s;
}

function addMessage(psid, role, content) {
  const s = getSession(psid);
  s.history.push({ role, content, ts: Date.now() });
  while (s.history.length > MAX_HISTORY) s.shift();
  s.updatedAt = Date.now();
  saveToDisk();
  return s;
}

/** প্রোফাইলে নতুন তথ্য যোগ; সত্যি ফেরত = কিছু নতুন এসেছে */
function updateProfile(psid, patch) {
  const s = getSession(psid);
  let changed = false;
  for (const [k, v] of Object.entries(patch)) {
    if (v && !s.profile[k]) {
      s.profile[k] = v;
      changed = true;
    }
  }
  if (changed) {
    s.updatedAt = Date.now();
    saveToDisk();
  }
  return changed;
}

/** AI-কে দেওয়ার জন্য: ছাত্র ইতিমধ্যে যা বলেছে তার সংক্ষিপ্তসার */
function profileSummary(profile) {
  const labels = {
    name: 'Name',
    phone: 'Phone',
    email: 'Email',
    course: 'Interested course/program',
    country: 'Target country',
    ielts: 'IELTS/score',
    level: 'Education level',
    notes: 'Other notes',
  };
  const parts = [];
  for (const [k, label] of Object.entries(labels)) {
    if (profile[k]) parts.push(`${label}: ${profile[k]}`);
  }
  return parts.length ? parts.join(' | ') : '(nothing collected yet)';
}

function allSessions() {
  return [...sessions.values()];
}

module.exports = {
  getSession,
  addMessage,
  updateProfile,
  profileSummary,
  allSessions,
  EMPTY_PROFILE,
};
