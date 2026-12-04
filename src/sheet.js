/**
 * Google Sheet-এ লিড সংরক্ষণ (Service Account দিয়ে)
 * ────────────────────────────────────────────────────
 * কী লাগবে (.env):
 *   GOOGLE_SERVICE_ACCOUNT_JSON = {"type":"service_account",...}   (পুরো JSON এক লাইনে)
 *   GOOGLE_SHEET_ID              = spreadsheet id (লিংকের /d/ এর পরের অংশ)
 *
 * কাজ: ছাত্রের নাম/ফোন/ইমেইল/কোর্স/দেশ ইত্যাদি যোগ হলে একটি লাইনে
 *      আপডেট হয় — প্রতি ছাত্রে একটি করে রো (থাকছে না নতুন লাইন)।
 *
 * কোনো কনফিগ না থাকলে data/leads.jsonl ফাইলে জমা থাকে (লোকাল ব্যাকআপ)।
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const {
  GOOGLE_SERVICE_ACCOUNT_JSON = '',
  GOOGLE_SHEET_ID = '',
} = process.env;

const DATA_DIR = path.join(__dirname, '..', 'data');
const FALLBACK_FILE = path.join(DATA_DIR, 'leads.jsonl');

const COLUMNS = [
  'Updated', 'PSID', 'Name', 'Phone', 'Email',
  'Course', 'Country', 'IELTS', 'Education', 'Last message',
];

let sa = null;
try {
  sa = GOOGLE_SERVICE_ACCOUNT_JSON ? JSON.parse(GOOGLE_SERVICE_ACCOUNT_JSON) : null;
} catch (err) {
  console.warn('⚠️ GOOGLE_SERVICE_ACCOUNT_JSON পড়া যায়নি:', err.message);
}

function isConfigured() {
  return !!(sa && sa.client_email && sa.private_key && GOOGLE_SHEET_ID);
}

/* ── Service Account JWT → access token ─────────────── */

function b64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function makeJwt() {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );
  const data = `${header}.${claims}`;
  const signature = crypto.createSign('RSA-SHA256').update(data).sign(sa.private_key);
  return `${data}.${b64url(signature)}`;
}

let tokenCache = { token: '', exp: 0 };

async function getAccessToken() {
  if (tokenCache.token && Date.now() < tokenCache.exp) return tokenCache.token;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: makeJwt(),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || `token HTTP ${res.status}`);
  }
  tokenCache = {
    token: data.access_token,
    exp: Date.now() + (Number(data.expires_in) - 120) * 1000,
  };
  return tokenCache.token;
}

async function sheetFetch(pathAndQuery, options = {}) {
  const token = await getAccessToken();
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${GOOGLE_SHEET_ID}/${pathAndQuery}`,
    {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    }
  );
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const err = new Error(data.error?.message || `Sheets HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ── একটি ছাত্র = একটি রো (আপডেট বা নতুন যোগ) ───────── */

const rowIndex = new Map(); // psid -> row number (মেমরিতে ক্যাশ)

function toRow(psid, profile, lastMessage) {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
  return [
    now,
    psid,
    profile.name || '',
    profile.phone || '',
    profile.email || '',
    profile.course || '',
    profile.country || '',
    profile.ielts || '',
    profile.level || '',
    (lastMessage || '').slice(0, 200),
  ];
}

function sameLead(a, b) {
  // শুধু গুরুত্বপূর্ণ কলাম মিলিয়ে দেখা (সময় বাদ)
  for (let i = 1; i < COLUMNS.length; i++) {
    if ((a[i] || '') !== (b[i] || '')) return false;
  }
  return true;
}

async function upsert(psid, profile, lastMessage) {
  const row = toRow(psid, profile, lastMessage);

  let r = rowIndex.get(psid);
  if (r) {
    const existing = await sheetFetch(
      `values/A${r}:J${r}?majorDimension=ROWS`
    );
    const old = existing.values?.[0] || [];
    if (sameLead(old, row)) return 'unchanged'; // কিছু নতুন নেই — লেখা নয়
    await sheetFetch(
      `values/A${r}:J${r}?valueInputOption=USER_ENTERED`,
      { method: 'PUT', body: JSON.stringify({ values: [row] }) }
    );
    return 'updated';
  }

  // নতুন ছাত্র — আগে খুঁজে দেখুন (রিস্টার্টের পরে ক্যাশ নেই বলে)
  const all = await sheetFetch('values/A:B?majorDimension=ROWS');
  const values = all.values || [];
  const found = values.findIndex((rw) => rw && rw[1] === psid);
  if (found >= 0) {
    const r2 = found + 1;
    rowIndex.set(psid, r2);
    const existing = await sheetFetch(`values/A${r2}:J${r2}?majorDimension=ROWS`);
    const old = existing.values?.[0] || [];
    if (sameLead(old, row)) return 'unchanged';
    await sheetFetch(`values/A${r2}:J${r2}?valueInputOption=USER_ENTERED`, {
      method: 'PUT',
      body: JSON.stringify({ values: [row] }),
    });
    return 'updated';
  }

  await sheetFetch('values/A:J:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS', {
    method: 'POST',
    body: JSON.stringify({ values: [row] }),
  });
  rowIndex.set(psid, values.length + 1);
  return 'appended';
}

/* ── লোকাল ব্যাকআপ (Sheet সেট করা না থাকলে বা ব্যর্থ হলে) ── */

function backupToLocal(psid, profile, lastMessage) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.appendFileSync(
      FALLBACK_FILE,
      JSON.stringify({ at: new Date().toISOString(), psid, profile, lastMessage }) + '\n'
    );
  } catch (err) {
    console.warn('⚠️ লিড ব্যাকআপ হয়নি:', err.message);
  }
}

/* ── ধারাবাহিকভাবে চালানো (একসাথে একাধিক রাইটে দ্বন্দ্ব এড়াতে) ── */

let queue = Promise.resolve();

/**
 * একটি ছাত্রের সর্বশেষ তথ্য Sheet-এ রেখে দেয় (fire-and-forget উপযোগী)
 */
function recordLead(psid, profile, lastMessage) {
  if (!psid) return Promise.resolve();
  const task = async () => {
    if (!isConfigured()) {
      backupToLocal(psid, profile, lastMessage);
      return 'local';
    }
    try {
      return await upsert(psid, profile, lastMessage);
    } catch (err) {
      console.warn(`⚠️ Sheet আপডেট ব্যর্থ (${err.status || ''} ${err.message}) — লোকাল ব্যাকআপ`);
      backupToLocal(psid, profile, lastMessage);
      rowIndex.clear(); // ক্যাশ সম্ভবত পুরনো
      return 'fallback';
    }
  };
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

module.exports = { recordLead, isConfigured, COLUMNS };
