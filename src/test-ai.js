/**
 * AI আলাদা টেস্ট — ফেসবুক ছাড়াই দেখুন AI কেমন উত্তর দেয়
 *
 * ব্যবহার:
 *   node src/test-ai.js "দাম কত?"
 *   node src/test-ai.js          (ডিফল্ট প্রশ্ন দিয়ে)
 */
require('dotenv').config();

const { generateReply } = require('./ai');

const question = process.argv[2] || 'আসসালামু আলাইকুম, আপনার সার্ভিস সম্পর্কে জানতে চাই।';

(async () => {
  console.log('❓ প্রশ্ন:', question);
  try {
    const reply = await generateReply(question, []);
    console.log('🤖 উত্তর:', reply);
  } catch (err) {
    console.error('❌ সমস্যা:', err.message);
    console.error('   .env ফাইলে OPENAI_API_KEY সঠিক আছে কিনা দেখুন।');
    process.exit(1);
  }
})();
