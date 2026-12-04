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

// যে ফাইলগুলো পুশ হবে
const FILES = [
  '.gitignore',
  '.env.example',
  'package.json',
  'package-lock.json',
  'README.md',
  'SETUP_GUIDE.md',
  'render.yaml',
  'src/index.js',
  'src/bot.js',
  'src/ai.js',
  'src/messenger.js',
  'src/safety.js',
  'src/test-ai.js',
  'src/test-e2e.js',
  'src/test-safety.js',
  'src/test-burst.js',
  'src/test-burst-webhook.js',
  'src/test-models.js',
  'src/push-github.js',
  'src/knowledge/knowledge.md',
];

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
  const content = fs.readFileSync(abs, 'utf8');
  const encoded = Buffer.from(content, 'utf8').toString('base64');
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
