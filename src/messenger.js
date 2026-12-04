/**
 * Facebook Messenger Graph API সাথে কথা বলার অংশ
 * ডকুমেন্টেশন: https://developers.facebook.com/docs/messenger-platform/reference/send-api/
 */

const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN || '';
const GRAPH_VERSION = 'v21.0';
const API_URL = `https://graph.facebook.com/${GRAPH_VERSION}/me/messages?access_token=${PAGE_ACCESS_TOKEN}`;

/** ইউজারকে "টাইপ করছে..." দেখানো */
async function senderAction(psid, action) {
  if (!PAGE_ACCESS_TOKEN) return;
  await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipient: { id: psid }, sender_action: action }),
  });
}

/** একটা টেক্সট মেসেজ পাঠানো */
async function sendText(psid, text) {
  if (!PAGE_ACCESS_TOKEN) {
    console.warn('PAGE_ACCESS_TOKEN নেই — মেসেজ পাঠানো যায়নি');
    return;
  }

  const payload = {
    recipient: { id: psid },
    message: { text },
    messaging_type: 'RESPONSE',
  };

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    console.error('Graph API error:', JSON.stringify(data.error || data));
  }
  return data;
}

module.exports = { sendText, senderAction };
