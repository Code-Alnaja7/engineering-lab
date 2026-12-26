/* ai.js: talking to ChatGPT, Claude or Gemini with the user's own key.
   This file only writes the questions and reads the answers. The key never comes here: Android keeps it and adds it (Ask.java).
   Formats read from the companies' own pages on 2026-12-26: OpenAI Responses API, Claude Messages API 2026-10-21, Gemini generateContent. */
(function (root) {
'use strict';
const WHO = {
  chatgpt: { name: 'ChatGPT', by: 'OpenAI', model: 'gpt-6.2-sol', family: /^gpt-[\d.]+-sol$/, page: 'platform.openai.com', pay: 'بيحاسبك على قد ما تسأل، من رصيد بتعبّيه بحسابك عند OpenAI. السؤال غالبًا قروش قليلة.' },
  claude: { name: 'Claude', by: 'Anthropic', model: 'claude-sonnet-5-6', family: /^claude-sonnet-/, page: 'platform.claude.com', pay: 'بيحاسبك على قد ما تسأل، من رصيد بتعبّيه بحسابك عند Anthropic. السؤال غالبًا قروش قليلة.' },
  gemini: { name: 'Gemini', by: 'Google', model: 'gemini-helium', family: /^gemini-(helium|[\d.]+-flash$)/, page: 'aistudio.google.com', pay: 'إله خطة مجانية. Google بتستعمل أسئلة الخطة المجانية حتى تحسّن منتجاتها، فلا تكتب إشي خاص.' },
};
const ROOM = 8000;                                                                                                   // most words (tokens) in one answer, its thinking included

/* a key pasted under the wrong name must not travel to another company */
function wrongKey(who, key) {
  const k = key.trim(); if (!/^[\x21-\x7E]{20,400}$/.test(k)) return 'هاد مش مفتاح كامل. انسخه من جديد.';
  const owner = /^sk-ant-/.test(k) ? 'claude' : /^sk-/.test(k) ? 'chatgpt' : /^(AIza|AQ\.)/.test(k) ? 'gemini' : who; return owner === who ? '' : 'هاد مفتاح ' + WHO[owner].name + '، مش ' + WHO[who].name + '.';
}
function body(who, model, system, turns) {
  const t = turns.map(x => ({ role: x.role, content: x.content }));
  if (who === 'claude') return { model, max_tokens: ROOM, system, messages: t };
  if (who === 'chatgpt') return { model, store: false, max_output_tokens: ROOM, input: [{ role: 'developer', content: system }, ...t] };
  return { systemInstruction: { parts: [{ text: system }] }, contents: t.map(x => ({ role: x.role === 'assistant' ? 'model' : 'user', parts: [{ text: x.content }] })), generationConfig: { maxOutputTokens: ROOM } };
}
/* the answer: { text, cut, refused } */
function read(who, j) {
  const out = (text, cut, refused) => ({ text: text.trim(), cut: !!cut, refused: !!refused });
  if (who === 'claude') return out((j.content || []).filter(b => b.type === 'text').map(b => b.text).join(''), j.stop_reason === 'max_tokens', j.stop_reason === 'refusal');
  if (who === 'chatgpt') { const c = (j.output || []).filter(o => o.type === 'message').flatMap(o => o.content || []); return out(c.filter(b => b.type === 'output_text').map(b => b.text).join(''), j.status === 'incomplete', c.some(b => b.type === 'refusal')); }
  const c = (j.candidates || [])[0] || {}, why = c.finishReason || ''; return out(((c.content || {}).parts || []).filter(p => p.text && !p.thought).map(p => p.text).join(''), why === 'MAX_TOKENS', !!(j.promptFeedback && j.promptFeedback.blockReason) || (why && !/^(STOP|MAX_TOKENS)$/.test(why)));
}
/* what went wrong, in one word */
function why(who, status, j) {
  const e = (j && j.error) || {}, code = String(e.code || '') + ' ' + String((e.details && e.details.error_code) || '') + ' ' + JSON.stringify(e.details || '') + ' ' + (e.type || ''), say = String(e.message || '');
  if (!status) return 'net';
  if (status === 401 || /API_KEY_INVALID/.test(code) || /api key not valid/i.test(say)) return 'key';
  if (status === 402 || /credit_balance_exhausted|insufficient_quota|spend_limit|usage_limit_exceeded|billing_error/.test(code) || /credit balance/i.test(say)) return 'money';
  if (status === 403) return /country|region|territory/i.test(say) ? 'country' : 'key';
  if (/location is not supported/i.test(say)) return 'country';
  if (status === 404) return 'model';
  if (status === 408 || status === 429 || status >= 500) return 'busy';
  return 'other';
}
const SAY = {
  net: 'ما في إنترنت. شغّل بيانات الموبايل، أو افصل من واي فاي القطعة وجرّب.', key: 'المفتاح مش مقبول عند {by}. انسخه كامل، أو اعمل واحد جديد.', money: 'ما في رصيد بحسابك عند {by}، أو وصلت الحد اللي حاططه.',
  busy: '{name} مضغوط، أو كثّرنا أسئلة. استنى دقيقة وجرّب.', model: '{by} غيّرت اسم الموديل. اختار غيره من شاشة المفتاح.', country: '{by} ما قبلت الشبكة اللي إنت عليها. إذا مشغّل VPN طفّيه وجرّب.',
  refused: '{name} ما جاوب على هاد السؤال. اسأله بطريقة تانية.', other: 'صار إشي غلط عند {by}. جرّب كمان مرة.',
};
const say = (who, k) => (SAY[k] || SAY.other).replace('{name}', WHO[who].name).replace('{by}', WHO[who].by);

/* the names of the models a key can use, newest first, without the ones that only draw, speak or search */
function models(who, j) {
  const skip = /image|audio|realtime|transcribe|tts|live|cyber|search|embed|codex|moderation|translate|robotics|computer/i;
  if (who === 'claude') return (j.data || []).filter(m => m.lifecycle !== 'retired').map(m => m.id);
  if (who === 'chatgpt') return (j.data || []).filter(m => /^gpt-\d/.test(m.id) && !skip.test(m.id)).sort((a, b) => b.created - a.created).map(m => m.id);
  return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, '')).filter(n => /^gemini-/.test(n) && !skip.test(n));
}
const pick = (who, ids, wanted) => ids.includes(wanted) ? wanted : ids.includes(WHO[who].model) ? WHO[who].model : ids.find(i => WHO[who].family.test(i)) || ids[0] || WHO[who].model;

/* the AI may ask the car for more: its last line is [اقرأ: 06 07 0C]. Only readings that this car has can pass, and only after the driver taps the button. */
function wants(text, has) {
  const pids = []; const clean = text.replace(/[\[【]\s*(?:اقرأ|إقرأ|أقرأ|اقرا|READ)\s*[::]?\s*([0-9A-Fa-f\s,،]+?)\s*[\]】]/g, (m, list) => { for (const p of list.toUpperCase().split(/[\s,،]+/)) if (has.includes(p) && !pids.includes(p)) pids.push(p); return ''; });
  return { text: clean.replace(/\n{3,}/g, '\n\n').trim(), pids: pids.slice(0, 6) };
}
const rules = (names, has) => [
  'أنت فاحص سيارات شاطر وصادق، بتساعد سوّاق بالأردن من جوّا تطبيق اسمه «سيارتي بتحكي». التطبيق بيقرأ من منفذ الفحص OBD2 قراءة بس، وما بيقدر يمسح ولا يغيّر إشي.',
  'احكي بلهجة أردنية بسيطة وجمل قصيرة، لحدا ما بيفهم بالسيارات. بدون جداول وبدون عناوين. اكتب كل رقم خانات، مثل 12. الجواب بينقرأ على موبايل، فخلّيه أقل من 150 كلمة.',
  'اعتمد على القراءات اللي وصلتك. إذا الجواب مش مبيّن منها، احكي إنه مش مبيّن. لا تخترع أرقام ولا أسعار قطع.',
  'الكود بيدل وين ندوّر، مش أي قطعة تتغيّر. ابدأ بأرخص وأسهل فحص بيقدر السوّاق يعمله بإيده وهو بأمان، والسيارة واقفة.',
  'إذا لمبة المحرك بترمّش، أو في لمبة حمرا، أو حرارة عالية، أو مشكلة بريك أو ستيرنج: أول جملة لازم تكون يوقف ويتصل بميكانيكي.',
  'لا تنصحه يمسح الأعطال قبل ما ينحل السبب.',
  ...(has.length ? ['إذا قراءة زيادة من السيارة بتغيّر جوابك، اطلبها: احكي بجملة شو لازم يعمل السوّاق (مثلًا: خلّي المحرك شغّال والسيارة واقفة)، وبعدها اكتب آخر سطر لحاله بهاد الشكل: [اقرأ: 06 07 0C]. بيطلعله زر، ولما يكبسه بيوصلك أقل ومتوسط وأعلى قيمة خلال 8 ثواني. لا تطلب أكتر من 6 قراءات، ولا تطلب إشي مش بالقائمة.', 'القائمة: ' + has.map(p => p + ' = ' + names[p][0]).join('، ') + '.'] : ['ما في سيارة مشبوكة هلأ، فلا تطلب قراءات زيادة.']),
].join('\n');
const api = { WHO, wrongKey, body, read, why, say, models, pick, wants, rules }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AI = api;
})(typeof window !== 'undefined' ? window : globalThis);
