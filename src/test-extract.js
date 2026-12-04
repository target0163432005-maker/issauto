// extractProfile + memory পরীক্ষা
const { extractProfile } = require('./extract');
const assert = require('assert');

const cases = [
  ['আমার নাম md mehedi hasan আমি international trade e porte chai', { name: 'Md Mehedi Hasan', course: 'International Trade' }],
  ['Amar nam Rahim', { name: 'Rahim' }],
  ['My name is John Doe', { name: 'John Doe' }],
  ['আমার ফোন 01603837489', { phone: '8801603837489' }],
  ['+880 1895-628863 এ কথা বলি', { phone: '8801895628863' }],
  ['contact me at rahim@gmail.com', { email: 'rahim@gmail.com' }],
  ['ami bachelor e porte chai china te', { country: 'China', level: 'Bachelor' }],
  ['I want to study MBBS in China', { course: 'MBBS', country: 'China', level: 'MBBS' }],
  ['my ielts is 6.5', { ielts: 'IELTS 6.5' }],
  ['ielts 7 paichi', { ielts: 'IELTS 7' }],
  ['HSC 2024 pass', { level: 'HSC' }],
  ['computer science e porechi', { course: 'Computer Science' }],
  ['amar naam', {}],
  ['kemon acho', {}],
];

let fail = 0;
for (const [text, expect] of cases) {
  const got = extractProfile(text);
  for (const [k, v] of Object.entries(expect)) {
    if (got[k] !== v) {
      fail++;
      console.log(`❌ "${text}" → ${k}: expected ${JSON.stringify(v)} got ${JSON.stringify(got[k])}`);
    }
  }
  for (const [k, v] of Object.entries(got)) {
    if (!(k in expect)) {
      fail++;
      console.log(`⚠️ "${text}" → unexpected ${k}=${JSON.stringify(v)}`);
    }
  }
}
console.log(fail === 0 ? '✅ extract: সব কেস পাস' : `❌ ${fail}টি সমস্যা`);
process.exit(fail ? 1 : 0);
