# ISSAUTO — ফেসবুক পেজ AI অটো-রিপ্লাঈ বট 🤖

পেজে কেউ মেসেজ দিলে বা কিছু জানতে চাইলে **AI নিজেই বাংলা/ইংরেজিতে উত্তর দেবে** —
আপনার পেজের তথ্য (দাম, সার্ভিস, কন্টাক্ট ইত্যাদি) অনুযায়ী।

---

## ✅ যা যা লাগবে

| জিনিস | কোথায় পাবেন | ফি |
|---|---|---|
| ফেসবুক পেজ (Admin/Editor হিসেবে) | আপনার অ্যাকাউন্ট | ফ্রি |
| Facebook Developer অ্যাকাউন্ট | https://developers.facebook.com | ফ্রি |
| OpenAI API Key (AI চালানোর জন্য) | https://platform.openai.com/api-keys | প্রতি মেসেজে খুব অল্প টাকা (~$0.001) |
| সার্ভার (Webhook-এর জন্য) | Render.com (রেকমেন্ডেড) | ফ্রি প্ল্যান আছে |

> 🧪 **প্রথমে লোকালি টেস্ট করে নিন**, তারপর Facebook App বানান, শেষে Render-এ ডিপ্লয় করুন।

---

## ধাপ ১ — লোকালি চালিয়ে দেখুন

Node.js 18+ ইনস্টল থাকা দরকার (https://nodejs.org)।

```bash
cd ISSAUTO
npm install
copy .env.example .env      # Windows: copy, Mac/Linux: cp .env.example .env
```

এবার `.env` ফাইলটি খুলে **সত্যিকারের তথ্য** বসান (আগে শুধু AI দিয়ে টেস্ট করলেও চলবে):

```bash
npm start
```

ব্রাউজারে http://localhost:3000 খুললে `✅ running` দেখাবে।

**AI আলাদা টেস্ট (ঐচ্ছিক):** `src/test-ai.js` ফাইলটি চালালে শুধু AI-এর উত্তর দেখতে পাবেন:

```bash
node src/test-ai.js "দাম কত?"
```

---

## ধাপ ২ — Facebook Developer App বানান

1. https://developers.facebook.com এ যান → **Get Started** (আপনার ফেসবুক দিয়ে লগইন)।
2. **Create App** → App type বেছে নিন **Business** → Next।
3. App name: `ISSAUTO Bot` (যেকোনো নাম) → **Create App**।
4. ড্যাশবোর্ডে **Add a product → Messenger → Set Up**।
5. বাঁ পাশে **Messenger → Settings** এ যান → **Generate Access Token** →
   আপনার পেজ সিলেক্ট করুন → **Page Access Token** কপি করে `.env` ফাইলে
   `PAGE_ACCESS_TOKEN=` এর পরে বসান।
6. **Settings → Basic** এ যান → **App Secret** কপি করে `.env`-এ `APP_SECRET=` এ বসান →
   পরে **Save** চাপুন।

---

## ধাপ ৩ — Render-এ ডিপ্লয় (সার্ভার চালু)

> এই ধাপটা আগে করুন, কারণ Facebook-এর Webhook একটা **HTTPS URL** চায়।

1. https://render.com এ সাইন আপ করুন (GitHub দিয়ে)।
2. এই ফোল্ডারটি GitHub-এ পুশ করুন (https://github.com/new এ নতুন রিপো বানিয়া `ISSAUTO` নামে)।
   ```bash
   git init
   git add .
   git commit -m "ISSAUTO fb ai bot"
   git branch -M main
   git remote add origin https://github.com/USERNAME/ISSAUTO.git
   git push -u origin main
   ```
3. Render Dashboard → **New → Web Service** → রিপো সিলেক্ট করুন।
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Plan: **Free**
4. **Environment** ট্যাবে `.env`-এর সব কী যোগ করুন:
   `APP_SECRET`, `VERIFY_TOKEN`, `PAGE_ACCESS_TOKEN`, `OPENAI_API_KEY`, `AI_MODEL` ইত্যাদি।
5. Deploy চাপুন → শেষে এমন কিছু URL পাবেন:
   `https://issauto-fb-bot.onrender.com`

🔗 **এই URL টি কপি করুন** — এটাই আপনার Webhook অ্যাড্রেস।

---

## ধাপ ৪ — Facebook-এ Webhook সেট করা

1. Facebook Developers → আপনার App → **Messenger → Settings** →
   **Configure Webhooks** (বা "Callback URL(s)")।
2. ফিল্ড দুটো পূরণ করুন:

   | Field | কী দিবেন |
   |---|---|
   | Callback URL | `https://issauto-fb-bot.onrender.com/webhook` |
   | Verify token | আপনার `.env` এর `VERIFY_TOKEN` মান (যেমন `issauto_secret_123`) |

3. **Verify and Save** চাপুন — সফল হলে ✅ দেখাবে।
   - ❌ হলে Render-এর লগ দেখুন (Logs) — সার্ভার চালু আছে কিনা, VERIFY_TOKEN মিলছে কিনা।
4. একই পাতায় **Webhook subscriptions** এ **messages**, **messaging_postbacks**
   টিক দিন → Save Changes।
5. **Subscribe to a Page** বাটনে ক্লিক করে আপনার পেজ সিলেক্ট করুন।

> ⚠️ App যতক্ষণ **Live** হয়নি, বট শুধু আপনার নিজের টেস্ট ইউজারদের উত্তর দেবে।
> **App Review → Permissions and Features → messenger** এ গিয়ে
> *Advanced Access* চাইলে (যেখানে পেজ অ্যাডমিন হিসেবে নিজেই যাচাই করা যায়)
> সাধারণ ইউজারদের জন্যও চালু হবে। পেজের অ্যাডমিন হলে সাধারণত
> **App Review ছাড়াই** আপনার পেজের সাথে কথা বলতে পারে।

---

## ধাপ ৫ — টেস্ট 🧪

1. আপনার পেজে গিয়ে **Send Message** চাপুন (বা অন্য অ্যাকাউন্ট থেকে মেসেজ দিন)।
2. "টাইপ করছে..." দেখাবে → কয়েক সেকেন্ড পরে বাংলা/ইংরেজি উত্তর আসবে।
3. AI ঠিকমতো উত্তর না দিলে → `.env` এর `OPENAI_API_KEY` আর `PAGE_ACCESS_TOKEN` মিলিয়ে নিন,
   এবং `src/knowledge/knowledge.md` ফাইলে আপনার পেজের তথ্য লিখুন।

---

## 📁 ফাইলগুলো

```
ISSAUTO/
├── .env.example          # সেটিংসের টেমপ্লেট (কপি করে .env বানান)
├── render.yaml           # Render ডিপ্লয় কনফিগ
├── src/
│   ├── index.js          # সার্ভার + Facebook webhook
│   ├── bot.js            # মেসেজ ধরে AI-কে পাঠায়
│   ├── ai.js             # AI (OpenAI) কল
│   ├── messenger.js      # ফেসবুকে মেসেজ পাঠানো
│   ├── test-ai.js        # AI আলাদা টেস্ট করার টুল
│   └── knowledge/
│       └── knowledge.md  # ⭐ এখানে আপনার পেজের তথ্য লিখুন
└── README.md
```

## ❓ সমস্যা হলে

| সমস্যা | সমাধান |
|---|---|
| Webhook verify হচ্ছে না | `VERIFY_TOKEN` দুই জায়গায় (`.env` ও Facebook) হুবহু মিলছে কিনা দেখুন |
| মেসেজ যাচ্ছে না | `PAGE_ACCESS_TOKEN` সঠিক কিনা, টোকেন expire হয়েছে কিনা দেখুন |
| AI একরকম উত্তর দিচ্ছে | `src/knowledge/knowledge.md` আরও বিস্তারিত করুন |
| Render free tier বন্ধ হয়ে যায় | ১৫ মিনিট কোনো request না এলে sleep করে; মেসেজ এলেই আবার চালু হয় |
