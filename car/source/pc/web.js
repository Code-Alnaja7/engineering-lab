/* web.js: the laptop page that needs no program at all. Chrome and Edge can talk to a Bluetooth or USB reader by themselves (Web Serial), on Windows and on a Mac.
   An AI key stays in the memory of this window and is gone when it closes; it is never written to the disk. The screens (app.js) use this exactly like the Android side. */
'use strict';
(() => {
  const S = navigator.serial, keys = {}, done = (id, job) => { job.then(t => nativeDone(id, true, t || ''), e => nativeDone(id, false, String(e.message || e))); }, late = (job, ms) => Promise.race([job, new Promise((y, n) => setTimeout(() => n(new Error('silent')), ms))]);
  let port = null, link = null, line = Promise.resolve();

  /* ---------- the line to the reader: sends one command and gives back what the reader says up to its ">" sign. The same rules as Link.java */
  class Link {
    constructor(p) { this.p = p; this.text = ''; this.out = p.writable.getWriter(); this.in = p.readable.getReader(); this.ear = this.listen(); }
    async listen() { try { for (;;) { const { value, done } = await this.in.read(); if (done) break; for (const b of value) if (b && b < 128) this.text += String.fromCharCode(b); if (this.bell) this.bell(); } } catch (e) { /* the reader went away */ } this.dead = true; if (this.bell) this.bell(); }
    until(ms) {
      return new Promise((y, n) => {
        const end = f => { clearTimeout(t); this.bell = null; f(); }, look = () => { const i = this.text.indexOf('>'); if (i >= 0) { const a = this.text.slice(0, i); this.text = ''; end(() => y(a)); } else if (this.dead) end(() => n(new Error('closed'))); };
        const t = setTimeout(() => end(() => y(null)), ms); this.bell = look; look();
      });
    }
    async ask(c, ms) {
      if (!OBD.allowed(c)) throw new Error('blocked'); if (this.dead) throw new Error('closed');
      this.text = ''; await late(this.out.write(new TextEncoder().encode(c + '\r')), 4000); const a = await this.until(Math.max(200, Math.min(ms, 40000))); if (a !== null) return a;
      const part = this.text; this.text = ''; await late(this.out.write(new Uint8Array([32])), 2000); await this.until(400); if (!part) throw new Error('silent'); return part;      // too late: one key press stops the reader, so its late answer is not taken for the next one
    }
    async close() { this.dead = true; for (const f of [() => late(this.in.cancel(), 1500), () => this.in.releaseLock(), () => this.out.releaseLock(), () => late(this.p.close(), 3000)]) try { await f(); } catch (e) {} }
  }
  async function drop() { const l = link; link = null; if (l) await l.close(); }
  async function connect(fresh) {
    if (!S) throw new Error('connect'); await drop(); if (fresh || !port) port = await S.requestPort();                 // the browser shows its own list, and the driver picks the reader
    for (const speed of [38400, 115200, 9600, 57600]) {                                                                 // a USB cable speaks at one of these; Bluetooth does not care
      await late(port.open({ baudRate: speed, bufferSize: 4096 }), 20000); try { await port.setSignals({ dataTerminalReady: true, requestToSend: true }); } catch (e) {}
      const l = new Link(port); try { if (/ELM|OBD|\d\.\d/i.test(await l.ask('ATZ', 2500))) { link = l; return ''; } } catch (e) {} await l.close();
    }
    throw new Error('connect');
  }
  const queue = job => { const mine = line.then(job, job); line = mine.catch(() => {}); return mine; };                 // one thing at a time: there is only one line to the car

  /* ---------- the three AI companies: only these addresses exist here, and the key travels in a header, never in an address */
  const TO = { claude: w => 'https://api.anthropic.com/v1/' + (w ? 'models?limit=100' : 'messages'), chatgpt: w => 'https://api.openai.com/v1/' + (w ? 'models' : 'responses'), gemini: (w, m) => 'https://generativelanguage.googleapis.com/v1beta/models' + (w ? '?pageSize=200' : '/' + encodeURIComponent(m) + ':generateContent') };
  const HEAD = { claude: k => ({ 'x-api-key': k, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' }), chatgpt: k => ({ Authorization: 'Bearer ' + k }), gemini: k => ({ 'x-goog-api-key': k }) };
  const PAGE = { claude: 'https://platform.claude.com/keys/api-keys', chatgpt: 'https://platform.openai.com/api-keys', gemini: 'https://aistudio.google.com/api-keys' }, SITE = { claude: 'https://claude.ai/new', chatgpt: 'https://chatgpt.com/', gemini: 'https://gemini.google.com/app' };
  async function ai(w, what, model, body) {
    if (!keys[w]) return JSON.stringify({ status: 401, body: '' }); const list = what === 'models', stop = new AbortController(), t = setTimeout(() => stop.abort(), 180000);
    try { const r = await fetch(TO[w](list, model), { method: list ? 'GET' : 'POST', headers: { ...HEAD[w](keys[w]), ...(list ? {} : { 'Content-Type': 'application/json' }) }, body: list ? undefined : body, redirect: 'error', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: stop.signal }); return JSON.stringify({ status: r.status, body: await r.text() }); } finally { clearTimeout(t); }
  }
  const go = url => open(url, '_blank', 'noopener');
  window.Native = {
    pc: true, pick: true, connectBluetooth: (id, which) => done(id, queue(() => connect(which === 'new'))), ask: (id, c, ms) => done(id, queue(() => { if (!link) throw new Error('closed'); return link.ask(c, ms); })), close: () => { queue(drop); },
    ai: (id, ...a) => done(id, ai(...a)), aiKey: (id, w, k) => { if (k) keys[w] = k; else delete keys[w]; nativeDone(id, true, ''); }, aiState: () => JSON.stringify(Object.fromEntries(Object.entries(keys).map(([w, k]) => [w, '••••' + k.slice(-4)]))), aiPage: w => go(PAGE[w]), settings: () => {},
    copy: t => navigator.clipboard.writeText(t), share: t => navigator.clipboard.writeText(t).then(() => { toast('انتسخ. الصقه هناك'); go(SITE[who]); }, () => toast('ما انتسخ. افتح «شوف التقرير» وانسخه')),
  };
  if (!S) addEventListener('DOMContentLoaded', () => { const b = document.querySelector('#listbt'); b.disabled = true; b.firstElementChild.textContent = 'افتح هاي الصفحة بـ Chrome أو Edge'; });
})();
