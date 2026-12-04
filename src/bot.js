const { sendText, senderAction } = require('./messenger');
const { generateReply } = require('./ai');
const { inputGuard, outputGuard, isRateLimited } = require('./safety');

/** প্রতি ইউজারের সাম্প্রতিক কথোপকথন মনে রাখার জন্য (মেমরিতে) */
const conversations = new Map();
const MAX_TURNS = 10;
const FALLBACK =
  'দুঃখিত, একটু সমস্যা হচ্ছে। অনুগ্রহ করে আবার লিখুন — অথবা আপনার নাম ও নম্বর রেখে দিন, আমরা যোগাযোগ করব। 🙏';

function remember(psid, role, content) {
  const list = conversations.get(psid) || [];
  list.push({ role, content });
  while (list.length > MAX_TURNS * 2) list.shift();
  conversations.set(psid, list);
}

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

  const history = conversations.get(psid) || [];
  remember(psid, 'user', text);

  let answer;
  try {
    answer = await generateReply(text, history);
  } catch (err) {
    console.error('AI failed, sending fallback:', err.message);
    answer = FALLBACK;
  }

  // ফিল্টার ৩: উত্তর পাঠানোর আগে শেষবার যাচাই
  answer = outputGuard(answer);
  if (!answer) answer = FALLBACK;

  remember(psid, 'assistant', answer);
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
