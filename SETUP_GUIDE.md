# 🔧 ধাপে ধাপে লাইভ সেটআপ গাইড (ধাপ ৪ – ৯)

> একে একে করুন। প্রতিটা ধাপের শেষে **[✅ হয়েছে]** লিখে দিন।
> কোথাও আটকে গেলে সেই ধাপের স্ক্রিনশট/লিখিত সমস্যা পাঠান — আমি ধরে দেব।

---

## ধাপ ৪ — AI-এর API Key বানানো

আপনার কম্পিউটারে `.env` ফাইলটি Notepad দিয়ে খুলতে পারেন:
`C:\Users\mehed\OneDrive\Desktop\ISSAUTO\.env`

**সুপারিশ: বিনামূল্যে শুরু করতে চাইলে Groq বেছে নিন (ফ্রি), নাহলে OpenAI (খুব অল্প পয়সা)।**

### ৪ক. Groq (ফ্রি — রেকমেন্ডেড)
1. https://console.groq.com এ যান → **Sign Up** (Google/GitHub দিয়ে) → ইমেইল ভেরিফাই করুন।
2. বাঁ পাশে **API Keys** এ যান → **Create API Key** → নাম: `issauto` → **Submit**।
3. যে key দেখাবে (`gsk_...`) **একবারই দেখা যায়** — কপি করুন।
4. `.env` ফাইলে এভাবে বসান:
   ```
   OPENAI_API_KEY=gsk_আপনার_key_here
   OPENAI_BASE_URL=https://api.groq.com/openai/v1
   AI_MODEL=llama-3.3-70b-versatile
   ```

### ৪খ. OpenAI (পেইড, প্রতি মেসেজে ~০.০১ টাকা)
1. https://platform.openai.com এ যান → Sign up (Google/GitHub) → ইমেইল + ফোন ভেরিফাই।
2. নিচের লিংকে যান: https://platform.openai.com/api-keys
3. **Create new secret key** → Name: `issauto` → **Create** → key (`sk-...`) কপি করুন।
4. ⚠️ কাজ করতে হলে ক্রেডিট দিতে হবে:
   https://platform.openai.com/settings/organization/billing → **Add payment method** →
   ন্যূনতম **$5** যোগ করুন। (বাংলাদেশি কার্ড/বিকাশ-ভিত্তিক কার্ড নিয়ে সমস্যা হলে Groq ব্যবহার করুন)
5. `.env` এ:
   ```
   OPENAI_API_KEY=sk-আপনার_key_here
   OPENAI_BASE_URL=https://api.openai.com/v1
   AI_MODEL=gpt-4o-mini
   ```

**টেস্ট করুন** (PowerShell খুলে):
```powershell
cd C:\Users\mehed\OneDrive\Desktop\ISSAUTO
npm.cmd start
# নতুন একটা PowerShell উইন্ডোতে:
node src/test-ai.js "দাম কত?"
```
সঠিক উত্তর এলে **[✅ হয়েছে]** — ধাপ ৫-এ যান।

---

## ধাপ ৫ — Facebook Developer App বানানো

1. https://developers.facebook.com এ যান → উপরে **Get Started** → আপনার ফেসবুক দিয়ে লগইন।
2. (প্রথমবার) যেকোনো একটা দেশ সিলেক্ট → নাম/ইমেইল/রোল (Owner) → সব terms টিক → **Submit**।
3. উপরে **My Apps → Create App**।
4. App type: **Business** → **Next**।
5. App name: `ISSAUTO Bot` → Contact email বসান → **Create App**।
   (এখানে ফেসবুক পাসওয়ার্ড/2FA চাইতে পারে)
6. ড্যাশবোর্ডে **Messenger → Set Up** ক্লিক করুন (Add a product)।
7. **অ্যাপ ID** ও **App Secret** নোট করুন:
   বাঁ পাশে **Settings → Basic** → **Show** চাপে App Secret দেখাবে → কপি।

**[✅ হয়েছে]**

---

## ধাপ ৬ — Page Access Token + App Secret কপি করে `.env`-এ বসানো

1. বাঁ পাশে **Messenger → Settings** এ যান।
2. **Access Tokens** সেকশনে **Generate new token** → আপনার পেজ সিলেক্ট →
   পারমিশনে `pages_messaging`, `pages_manage_metadata` টিক দিন → **Generate access token**।
   (এটা **User token**, তাই লম্বা জীবনের জন্য রূপান্তর করুন)
3. লম্বা জীবনের টোকেন বানান — ব্রাউজারে এই URL-এ `PAGE_ID` আর `APP_ID` বসিয়ে যান:
   ```
   https://graph.facebook.com/v21.0/oauth/access_token?grant_type=fb_exchange_token&client_id=APP_ID&client_secret=APP_SECRET&fb_exchange_token=আগের_টোকেন
   ```
   যে `access_token` পাবেন সেটাই **Page token** হিসেবে ব্যবহার হবে (অথবা পরের ধাপে Graph API Explorer থেকেও নিতে পারেন)।
4. **Page token** দিয়ে Page-এর token নিন — https://developers.facebook.com/tools/explorer এ যান:
   - Get Token → **Page Access Token** → আপনার পেজ সিলেক্ট → Allow।
   - যে token দেখাবে (২৫০+ অক্ষরের, `EAA...` দিয়ে শুরু) সেটা কপি করুন।
5. `.env` ফাইল খুলে বসান:
   ```
   PAGE_ACCESS_TOKEN=EAA...আপনার_টোকেন...
   APP_SECRET=আপনার_App_Secret
   VERIFY_TOKEN=issauto_secret_123
   ```
   (`VERIFY_TOKEN` এর মান নিজে ঠিক করে নেন — মনে রাখুন, পরে ওটাই লিখতে হবে Facebook-এ)

**[✅ হয়েছে]**

---

## ধাপ ৭ — Render-এ সার্ভার চালু করা

1. আগে GitHub-এ আপলোড: https://github.com/new এ যান → নাম: `ISSAUTO` → **Private** বেছে নিন →
   **Create repository** → নিচের কমান্ডগুলো চালান (Git না থাকলে GitHub Desktop ব্যবহার করুন):
   ```powershell
   cd C:\Users\mehed\OneDrive\Desktop\ISSAUTO
   git init
   git add .
   git commit -m "issauto fb ai bot"
   git branch -M main
   git remote add origin https://github.com/USERNAME/ISSAUTO.git
   git push -u origin main
   ```
   ⚠️ `.env` ফাইল কখনো গিটে যাবে না (`.gitignore`-এ বাদ দেওয়া আছে — তবে চোখ রাখুন)।
2. https://render.com এ sign up (GitHub দিয়ে) → **New → Web Service** → রিপো `ISSAUTO` সিলেক্ট।
3. সেটিংস:
   - Name: `issauto-fb-bot`
   - Runtime: **Node**
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Plan: **Free**
4. **Environment** ট্যাবে যোগ করুন: `APP_SECRET`, `VERIFY_TOKEN`, `PAGE_ACCESS_TOKEN`,
   `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `AI_MODEL`
5. **Create Web Service** → ১-২ মিনিট বসুন → সবুজ হলে URL পাবেন:
   `https://issauto-fb-bot.onrender.com` ← **কপি করুন**

**[✅ হয়েছে]**

---

## ধাপ ৮ — `knowledge.md` ফাইলে পেজের তথ্য লেখা

ফাইল: `C:\Users\mehed\OneDrive\Desktop\ISSAUTO\src\knowledge\knowledge.md`

নমুনা মুছে আপনার সত্যিকারের তথ্য বসান:
- পেজের নাম ও কী করেন
- ফোন/হোয়াটসঅ্যাপ নম্বর, ইমেইল, ঠিকানা, অফিসের সময়
- পণ্য/সার্ভিসের তালিকা ও দাম
- ডেলিভারি, পেমেন্ট, রিটার্ন নিয়ম
- সাধারণ প্রশ্নের উত্তর (FAQ)

> লেখা শেষে এই ফাইল GitHub-এ push করতে হবে, তাহলেই Render-এর বট নতুন তথ্য ব্যবহার করবে।
> অর্থাৎ:
> ```powershell
> git add src/knowledge/knowledge.md
> git commit -m "update knowledge"
> git push
> ```

**[✅ হয়েছে]** — (চাইলে আমাকে তথ্যগুলো বলুন, আমি ফাইলে লিখে push করে দেব।)

---

## ধাপ ৯ — Facebook-এ Webhook যুক্ত করা + টেস্ট

1. https://developers.facebook.com/apps এ আপনার `ISSAUTO Bot` অ্যাপে যান।
2. বাঁ পাশে **Messenger → Settings** → **Webhooks** সেকশন → **Callback URL(s) → Edit**:
   ```
   https://issauto-fb-bot.onrender.com/webhook
   ```
3. **Verify token** এ সেটা দিন যেটা `.env` ও Render-এ দিয়েছেন (যেমন `issauto_secret_123`)।
4. **Verify and Save** → ✅ সফল হলে সবুজ দেখাবে।
   ❌ হলে: Render-এর **Logs** ট্যাবে দেখুন সার্ভার চালু আছে কিনা, VERIFY_TOKEN দুই জায়গায় মিলছে কিনা।
5. একই পাতায় **Event Subscriptions → Edit** → যোগ করুন: `messages`, `messaging_postbacks` → Save।
6. নিচের **Subscribe to a Page** বাটনে চাপ দিয়ে আপনার পেজ সিলেক্ট করুন → Subscribe।
7. টেস্ট: আপনার পেজে গিয়ে **Message** চেপে লিখুন —
   "টাইপ করছে..." → কয়েক সেকেন্ড পরে উত্তর আসবে 🎉

**[✅ হয়েছে]**

---

## 🆘 সমস্যা হলে দ্রুত সমাধান

| লক্ষণ | সমাধান |
|---|---|
| Verify and Save লাল হয় | Render-এর লগ দেখুন; `VERIFY_TOKEN` হুবহু মিলছে কিনা |
| মেসেজে উত্তর আসছে না | Messenger → Settings-এর **Page token** expire হয়েছে → নতুন টোকেন বানিয়ে Render-এ বদলান |
| AI ভুল উত্তর দিচ্ছে | `knowledge.md` বাড়ান, তারপর git push |
| `npm` চলছে না | PowerShell-এ `npm.cmd start` লিখুন |
| Render বন্ধ হয়ে যায় | Free plan ১৫ মিনিট অলস থাকলে sleep করে; মেসেজ এলেই জেগে ওঠে |
