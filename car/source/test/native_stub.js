/* stands in for the Android side when the screens are tested in a desktop browser: a pretend car on "Wi-Fi", and answers in the exact shapes the three companies document */
(() => {
  const keys = {}, log = window.__log = []; let car = null; const done = (id, ok, text, ms = 30) => setTimeout(() => window.nativeDone(id, ok, text), ms); window.__next = [];
  const said = (who, t) => who === 'claude' ? { type: 'message', role: 'assistant', content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: t }], stop_reason: 'end_turn' } : who === 'chatgpt' ? { output: [{ type: 'reasoning', summary: [] }, { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t, annotations: [] }] }], status: 'completed' } : { candidates: [{ content: { parts: [{ text: t }], role: 'model' }, finishReason: 'STOP' }] };
  window.Native = {
    connectWifi(id, h, p) { log.push(['wifi', h, p]); car = new SIM.SimCar('shake'); done(id, true, ''); }, ask(id, c, ms) { log.push(['ask', c]); done(id, true, car.answer(c) + '\r\r>', 12); }, close() { log.push(['close']); }, settings(w) { log.push(['settings', w]); }, share(t) { log.push(['share', t.length]); }, copy(t) { log.push(['copy', t.length]); },
    paired(id) { done(id, true, JSON.stringify([{ name: 'JBL Flip', address: '1' }, { name: 'OBDII', address: '2' }])); }, connectBluetooth(id, a) { log.push(['bt', a]); done(id, false, 'connect'); },
    aiState() { const o = {}; for (const k in keys) o[k] = '••••' + keys[k].slice(-4); return JSON.stringify(o); }, aiKey(id, who, k) { log.push(['key', who, k.length]); if (k) keys[who] = k; else delete keys[who]; done(id, true, ''); }, aiPage(who) { log.push(['page', who]); },
    ai(id, who, what, model, body) {
      log.push(['ai', who, what, model, body.length]); if (body) window.__body = JSON.parse(body); if (!keys[who]) return done(id, true, JSON.stringify({ status: 401, body: '{"error":{}}' }));
      if (keys[who].includes('wrong')) return done(id, true, JSON.stringify({ status: 401, body: '{"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}' }), 200);
      if (what === 'models') return done(id, true, JSON.stringify({ status: 200, body: JSON.stringify(who === 'gemini' ? { models: [{ name: 'models/gemini-helium', supportedGenerationMethods: ['generateContent'] }] } : { data: [{ id: who === 'claude' ? 'claude-sonnet-5-6' : 'gpt-6.2-sol', created: 2 }, { id: who === 'claude' ? 'claude-opus-5-6' : 'gpt-6-luna', created: 1 }] }) }), 200);
      const n = window.__next.shift(); done(id, true, JSON.stringify(typeof n === 'number' ? { status: n, body: '' } : { status: 200, body: JSON.stringify(said(who, n || 'تمام.')) }), 700);
    },
  };
})();
