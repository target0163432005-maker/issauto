require('dotenv').config();

const express = require('express');
const crypto = require('crypto');

const { handleIncoming } = require('./bot');
const { allSessions, profileSummary } = require('./memory');
const { isConfigured } = require('./sheet');

const {
  APP_SECRET = '',
  VERIFY_TOKEN = '',
  LEADS_TOKEN = '',
  PORT = process.env.PORT || 3000,
} = process.env;

const app = express();

/**
 * Meta থেকে আসা signature যাচাই (APP_SECRET দিয়ে HMAC SHA-256) —
 * body parse করার সময়ই raw body দিয়ে যাচাই হয়
 */
function verifySignature(req, _res, buf) {
  const signature = req.headers['x-hub-signature-256'];

  // লোকাল ডেভেলপমেন্টে APP_SECRET সেট করা না থাকলে যাচাই বাদ
  if (!APP_SECRET) {
    req.signatureValid = true;
    return;
  }
  // APP_SECRET সেট থাকা অবস্থায় সই ছাড়া কোনো রিকোয়েস্ট গ্রহণযোগ্য নয়
  // (নাহলে যে কেউ নকল Facebook event পাঠিয়ে বটকে মেসেজ পাঠাতে পারত)
  if (!signature) {
    req.signatureValid = false;
    return;
  }

  const expected =
    'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(buf).digest('hex');
  const a = Buffer.from(signature, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  req.signatureValid = a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Facebook webhook JSON পাঠায় — তাই body parser দরকার
app.use(express.json({ limit: '1mb', verify: verifySignature }));
app.use(express.urlencoded({ extended: true, verify: verifySignature }));

app.get('/', (_req, res) => {
  res.send('ISSAUTO Facebook AI Bot is running ✅');
});

/**
 * Facebook প্রথমবার webhook URL যাচাই করে — GET request পাঠায়
 * সঠিক VERIFY_TOKEN ফেরত দিলে অনুমোদন হয়
 */
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('✅ Webhook verified');
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

app.post('/webhook', (req, res) => {
  // অবৈধ/মিথ্যা signature হলে গ্রহণ করা হয় না
  if (req.signatureValid === false) {
    console.log('❌ Invalid signature — request rejected');
    return res.sendStatus(403);
  }

  // আগে 200 OK পাঠানো জরুরি, নাহলে Facebook পুনরায় পাঠায়
  res.sendStatus(200);

  const body = req.body;
  if (body.object !== 'page') return;

  const entries = Array.isArray(body.entry) ? body.entry : [];
  for (const entry of entries) {
    const events = Array.isArray(entry.messaging) ? entry.messaging : [];
    for (const event of events) {
      // একই মেসেজ বারবার না আসে সে জন্য
      if (event.message && event.message.is_echo) continue;
      handleIncoming(event).catch((err) =>
        console.error('Error handling event:', err.message)
      );
    }
  }
});

/**
 * কালেক্ট করা লিড দেখার প্রাইভেট পেজ —
 * /leads?token=আপনার_LEADS_TOKEN
 * Google Sheet কানেক্ট থাকলে সেখানেও একই তথ্য যায়।
 */
app.get('/leads', (req, res) => {
  if (!LEADS_TOKEN || req.query.token !== LEADS_TOKEN) return res.sendStatus(403);

  const leads = allSessions()
    .filter((s) => Object.values(s.profile).some(Boolean))
    .map((s) => ({
      psid: s.psid,
      updated: new Date(s.updatedAt).toISOString(),
      profile: s.profile,
      summary: profileSummary(s.profile),
      turns: s.history.length,
    }))
    .sort((a, b) => (a.updated < b.updated ? 1 : -1));

  res.json({
    googleSheet: isConfigured() ? 'connected' : 'not configured',
    totalSessions: allSessions().length,
    leadsWithInfo: leads.length,
    leads,
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  if (!process.env.PAGE_ACCESS_TOKEN) console.warn('⚠️  PAGE_ACCESS_TOKEN সেট করা নেই');
  const providers = [
    process.env.GEMINI_API_KEY && 'gemini',
    process.env.OPENAI_API_KEY && 'groq',
  ].filter(Boolean);
  if (!providers.length) console.warn('⚠️  কোনো AI API key সেট করা নেই (GEMINI_API_KEY / OPENAI_API_KEY)');
  else console.log(`🧠 AI প্রোভাইডার: ${providers.join(' → ')}`);
});
