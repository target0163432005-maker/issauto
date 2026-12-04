/**
 * GitHub API দিয়ে রিপোজিটরি বানিয়ে সব কোড পুশ করে (git লাগে না)
 *   node src/push-github.js
 * নোট: .env কখনো পুশ হয় না (সিক্রেট)।
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const TOKEN = process.env.GITHUB_TOKEN;
const OWNER = process.env.GITHUB_USER;
const REPO = process.env.GITHUB_REPO || 'issauto';
const API = 'https://api.github.com';

if (!TOKEN || !OWNER) {
  console.error('GITHUB_TOKEN / GITHUB_USER সেট করা নেই');
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${TOKEN}`,
  'User-Agent': 'issauto-push',
  Accept: 'application/vnd.github+json',
};

const ROOT = path.join(__dirname, '..');

// যেসব ডিরেক্টরি/ফাইল পুশ হবে না
const IGNORE_DIRS = new Set(['node_modules', 'data', '.git', '.github']);
const IGNORE_FILES = new Set(['.env']);

// রিপোর ভেতরের সব টেক্সট ফাইল অটো-স্ক্যান (নতুন ফাইল যোগ হলেও পুশ হবে)
function walk(dir, base = '') {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    if (IGNORE_FILES.has(name)) continue;
    const abs = path.join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    let st;
    try {
      st = fs.statSync(abs);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      if (IGNORE_DIRS.has(name)) continue;
      out.push(...walk(abs, rel));
    } else if (st.size > 0 && st.size < 2_000_000) {
      out.push(rel);
    }
  }
  return out;
}

const FILES = walk(ROOT).sort();

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function ensureRepo() {
  const { status, data } = await api('POST', `${API}/user/repos`, {
    name: REPO,
    description: "ISSAUTO — AI auto-reply bot for Facebook page International Student's Solution",
    private: true,
    auto_init: false,
  });
  if (status === 201) return console.log(`✅ রিপো তৈরি: ${data.full_name} (private)`);
  if (status === 422) return console.log(`ℹ️  রিপো আগেই আছে: ${OWNER}/${REPO}`);
  throw new Error(`repo create failed: ${status} ${JSON.stringify(data).slice(0, 300)}`);
}

async function pushFile(rel) {
  const abs = path.join(ROOT, rel);
  const buf = fs.readFileSync(abs);
  if (buf.includes(0)) return console.log(`  ⏭️  ${rel} (বাইনারি — বাদ)`); // ছবি/বাইনারি পুশ হয় না
  const encoded = buf.toString('base64');
  const apiPath = rel.replace(/\\/g, '/');

  // আগে থেকে আছে কিনা
  const existing = await api('GET', `${API}/repos/${OWNER}/${REPO}/contents/${encodeURIComponent(apiPath)}`);
  const sha = existing.status === 200 ? existing.data.sha : undefined;

  const { status, data } = await api('PUT', `${API}/repos/${OWNER}/${REPO}/contents/${encodeURIComponent(apiPath)}`, {
    message: `${sha ? 'update' : 'add'}: ${apiPath}`,
    content: encoded,
    sha,
  });
  if (status === 200 || status === 201) {
    console.log(`  ✅ ${apiPath}`);
    return;
  }
  console.log(`  ❌ ${apiPath} → ${status} ${JSON.stringify(data).slice(0, 200)}`);
}

(async () => {
  console.log(`🔐 অ্যাকাউন্ট: ${OWNER} | রিপো: ${REPO}`);
  await ensureRepo();
  for (const f of FILES) await pushFile(f);
  console.log(`\n🎉 সব ফাইল পুশ হয়ে গেছে → https://github.com/${OWNER}/${REPO}`);
})();
