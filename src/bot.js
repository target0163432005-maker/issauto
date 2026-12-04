const { sendText, senderAction } = require('./messenger');
const { generateReply } = require('./ai');
const { inputGuard, outputGuard, isRateLimited } = require('./safety');
const { getSession, addMessage, updateProfile } = require('./memory');
const { extractProfile } = require('./extract');
const { recordLead } = require('./sheet');

const FALLBACK =
  'দুঃখিত, একটু সমস্যা হচ্ছে। অনুগ্রহ করে আবার লিখুন — অথবা আপনার নাম ও নম্বর রেখে দিন, আমরা যোগাযোগ করব। 🙏';

async function replyTo(psid, text) {
  // ফিল্টার ১: স্প্যাম/স্টর্ম নিয়ন্ত্রণ — একজন ইউজার মিনিটে সর্বোচ্চ ৮টা
  if (isRateLimited(psid)) return;

  // ফিল্টার ২: নিষিদ্ধ/সংবেদনশীল বিষয় — AI-কে ডাকাই হয় না
  const blocked = inputGuard(text);
  if (blocked) {
    console.log(`🛡️ নিরাপদ উত্তর (AI ছাড়া) [${psid}]`);
    await sendText(psid, blocked);
    return;
  }

  // মেমরি: আগের কথোপকথন + ইতিমধ্যে জানা পরিচয়
  const session = getSession(psid);
  const history = session.history.slice(); // এই মেসেজের আগের অংশ
  addMessage(psid, 'user', text);

  // মেসেজ থেকে নতুন তথ্য (নাম/ফোন/কোর্স/দেশ ইত্যাদি) বের করে মেমরিতে রাখা
  const patch = extractProfile(text);
  const learned = Object.keys(patch).length ? updateProfile(psid, patch) : false;
  if (Object.keys(patch).length) {
    console.log(`📝 তথ্য পাওয়া গেছে [${psid}]:`, JSON.stringify(patch));
  }

  let answer;
  try {
    answer = await generateReply(text, history, session.profile);
  } catch (err) {
    console.error('AI failed, sending fallback:', err.message);
    answer = FALLBACK;
  }

  // ফিল্টার ৩: উত্তর পাঠানোর আগে শেষবার যাচাই
  answer = outputGuard(answer);
  if (!answer) answer = FALLBACK;

  addMessage(psid, 'assistant', answer);

  // Google Sheet-এ লিড (নতুন তথ্য পেলে বা প্রথমবার) — ব্লক করে না
  const worthSaving =
    learned || session.history.length <= 2 || Object.keys(patch).length > 0;
  if (worthSaving) {
    recordLead(psid, session.profile, text).catch((err) =>
      console.warn('⚠️ লিড সেভ হয়নি:', err.message)
    );
  }

  console.log(`🤖 উত্তর [${psid}]: ${answer}`);
  await sendText(psid, answer);
}

/** Facebook থেকে আসা যেকোনো event (message / postback) হ্যান্ডেল করে */
async function handleIncoming(event) {
  const psid = event?.sender?.id;
  if (!psid) return;

  // টেক্সট মেসেজ
  if (event.message?.text) {
    const text = event.message.text.trim();
    if (!text) return;

    console.log(`📩 [${psid}] ${text}`);
    await senderAction(psid, 'typing_on').catch(() => {});
    await replyTo(psid, text);
    await senderAction(psid, 'typing_off').catch(() => {});
    return;
  }

  // "Get Started" বাটন বা Quick Reply পোস্টব্যাক
  if (event.postback?.payload) {
    const payload = event.postback.payload;
    const welcome =
      payload === 'GET_STARTED'
        ? 'আসসালামু আলাইকুম! 👋 আমাদের পেজে স্বাগতম। আপনি কী জানতে চান? লিখে জানান — আমি সাহায্য করব।'
        : `আপনি "${payload}" সিলেক্ট করেছেন। বিস্তারিত জানতে লিখে জানান।`;
    await sendText(psid, welcome);
    return;
  }

  // ছবি / ভিডিও / অন্যান্য — জানিয়ে দেওয়া হয়
  if (event.message?.attachments) {
    await sendText(
      psid,
      'আমি এখন শুধু টেক্সট বুঝতে পারি। আপনার প্রশ্নটি লিখে পাঠালে উত্তর দিতে পারব। 😊'
    );
  }
}

module.exports = { handleIncoming };
