/* obd.js: talks to an ELM327 reader and turns its answers into numbers and fault codes.
   There is no screen code here, so the same file runs inside the app, in a browser and in Node (see the test folder).
   The app only READS. The list of commands it may send is in allowed(), and the Android side checks the same list again. */
(function (root) {
'use strict';

/* ---------- what may be sent: setup commands, and the reading services 01 02 03 07 09 0A. Nothing that clears, tests or writes. */
const allowed = c => /^AT(Z|E0|L0|S0|H1|SP0|DPN|RV|AT1)$/.test(c) || /^01[0-9A-F]{2}$/.test(c) || /^02[0-9A-F]{2}00$/.test(c) || /^(03|07|0A)$/.test(c);

/* ---------- raw text from the reader -> one message per answering car computer */
const bytes = s => (s.match(/../g) || []).map(x => parseInt(x, 16));
const isCan = p => p >= 6;
function messages(text, protocol) {
  const lines = String(text).toUpperCase().replace(/SEARCHING\.*|BUS ?INIT:?\.*|OK(?=[0-9A-F])/g, '\r').split(/[\r\n>]+/).map(s => s.replace(/\s+/g, '')).filter(s => /^[0-9A-F]{7,}$/.test(s));
  const out = [], open = {};
  for (const line of lines) {
    if (!isCan(protocol)) { const b = bytes(line); if (b.length > 5) out.push({ ecu: line.slice(4, 6), data: b.slice(3, -1) }); continue; }   // older cars: 3 header bytes, data, checksum
    const h = protocol === 7 || protocol === 9 ? 8 : 3, ecu = line.slice(0, h), b = bytes(line.slice(h)), kind = b[0] >> 4;                    // CAN: sender, then ISO-TP
    if (kind === 0) out.push({ ecu, data: b.slice(1, 1 + (b[0] & 15)) });
    else if (kind === 1) open[ecu] = { len: ((b[0] & 15) << 8) | b[1], next: 1, data: b.slice(2) };
    else if (kind === 2 && open[ecu]) {
      const m = open[ecu];
      if ((b[0] & 15) !== m.next) { delete open[ecu]; continue; }                                                                             // a piece got lost: better no answer than a wrong one
      m.next = (m.next + 1) & 15; m.data.push(...b.slice(1));
      if (m.data.length >= m.len) { out.push({ ecu, data: m.data.slice(0, m.len) }); delete open[ecu]; }
    }
  }
  return out;
}
function problem(text) {
  const t = String(text).toUpperCase();
  if (/UNABLE TO CONNECT|BUS INIT:? ?\.*ERROR|CAN ERROR|BUS ERROR/.test(t)) return 'car';       // the reader works, the car does not answer
  if (/NO DATA/.test(t)) return 'nodata';
  if (/TIMEOUT/.test(t)) return 'timeout';
  if (/\?/.test(t)) return 'unknown';
  return '';
}

/* ---------- fault codes */
const code = (a, b) => 'PCBU'[a >> 6] + ((a >> 4) & 3) + (((a & 15) << 8) | b).toString(16).toUpperCase().padStart(3, '0');
function codes(text, service, protocol) {
  const found = [];
  for (const m of messages(text, protocol)) {
    if (m.data[0] !== service + 0x40) continue;
    const p = m.data.slice(isCan(protocol) ? 2 : 1), n = isCan(protocol) ? m.data[1]*2 : p.length;                       // CAN cars say first how many codes follow
    for (let i = 0; i + 1 < Math.min(p.length, n); i += 2) if (p[i] || p[i + 1]) { const c = code(p[i], p[i + 1]); if (!found.includes(c)) found.push(c); }
  }
  return found;
}

/* ---------- readings: name, unit, number of bytes, formula (SAE J1979) */
const w = (a, b) => a*256 + b, pct = a => a*100/255;
const PIDS = {
  '0C': ['سرعة المحرك', 'لفّة بالدقيقة', 2, (a, b) => w(a, b)/4, 0], '0D': ['سرعة السيارة', 'كم/س', 1, a => a, 0], '05': ['حرارة المحرك', '°', 1, a => a - 40, 0],
  '42': ['كهربا السيارة', 'فولت', 2, (a, b) => w(a, b)/1000, 1], '2F': ['البنزين', '%', 1, pct, 0], '5B': ['بطارية الهايبرد', '%', 1, pct, 0], '04': ['حمل المحرك', '%', 1, pct, 0], '11': ['دعسة البنزين', '%', 1, pct, 0],
  '0F': ['حرارة الهوا الداخل', '°', 1, a => a - 40, 0], '46': ['حرارة الجو', '°', 1, a => a - 40, 0], '5C': ['حرارة الزيت', '°', 1, a => a - 40, 0], '06': ['تعديل البنزين اللحظي', '%', 1, a => a/1.28 - 100, 1], '07': ['تعديل البنزين الطويل', '%', 1, a => a/1.28 - 100, 1],
  '10': ['كمية الهوا', 'غم/ث', 2, (a, b) => w(a, b)/100, 1], '0B': ['ضغط السحب', 'كيلوباسكال', 1, a => a, 0], '0E': ['توقيت الشرارة', '°', 1, a => a/2 - 64, 1], '1F': ['المحرك شغّال من', 'ثانية', 2, w, 0], '5E': ['صرف البنزين', 'لتر/س', 2, (a, b) => w(a, b)/20, 1],
  '21': ['المسافة واللمبة ضاوية', 'كم', 2, w, 0], '30': ['مرّات التحمية بعد مسح الأعطال', 'مرّة', 1, a => a, 0], '31': ['المسافة من آخر مسح للأعطال', 'كم', 2, w, 0], '4D': ['الوقت واللمبة ضاوية', 'دقيقة', 2, w, 0],
};
function value(text, pid, protocol, service = 1) {
  const [, , n, f] = PIDS[pid], skip = service === 2 ? 3 : 2;
  for (const m of messages(text, protocol)) if (m.data[0] === service + 0x40 && m.data[1] === parseInt(pid, 16) && m.data.length >= skip + n) return f(...m.data.slice(skip, skip + n));
  return null;
}
const show = (pid, v) => v === null || v === undefined ? '--' : v.toFixed(PIDS[pid][4]).replace(/^-0(\.0+)?$/, '0$1');

/* ---------- service 01, PID 01: is the lamp on, how many faults, which self-tests are finished */
function monitor(text, protocol) {
  const r = { lamp: false, count: 0, tests: 0, waiting: 0, ok: false }, bits = x => { let n = 0; for (; x; x >>= 1) n += x & 1; return n; };
  for (const m of messages(text, protocol)) {
    if (m.data[0] !== 0x41 || m.data[1] !== 1 || m.data.length < 6) continue;
    const [A, B, C, D] = m.data.slice(2); r.ok = true; r.lamp = r.lamp || A > 127; r.count += A & 127;
    r.tests += bits(B & 7) + bits(C); r.waiting += bits((B >> 4) & B & 7) + bits(D & C);
  }
  return r;
}

/* ---------- the conversation with the car. ask(command, milliseconds) must give back the reader's text as a promise */
class Reader {
  constructor(ask) { this.raw = ask; this.protocol = 6; this.has = new Set(); this.line = Promise.resolve(); }
  ask(c, ms = 3000) { if (!allowed(c)) return Promise.reject(new Error('not a reading command: ' + c)); const mine = this.line.then(() => this.raw(c, ms)); this.line = mine.catch(() => {}); return mine; }   // one question at a time: there is only one line to the car
  async wake(step = () => {}) {
    step('بصحّي القطعة', .06);
    const hi = await this.ask('ATZ', 5000); if (!/ELM|OBD|\d\.\d/i.test(hi)) { const again = await this.ask('ATZ', 5000); if (!/ELM|OBD|\d\.\d/i.test(again)) throw new Error('reader'); }
    for (const c of ['ATE0', 'ATL0', 'ATS0', 'ATH1', 'ATAT1', 'ATSP0']) await this.ask(c);
    step('بدوّر على كمبيوتر المحرك', .18);
    let t = await this.ask('0100', 30000); if (problem(t) || !/41 ?00/.test(t)) t = await this.ask('0100', 15000);
    if (!/41 ?00/i.test(t)) throw new Error('car');
    const p = (await this.ask('ATDPN')).toUpperCase().replace(/[^0-9A-F]/g, ''); this.protocol = parseInt(p.slice(-1), 16) || 6;
    if (!messages(t, this.protocol).length) t = await this.ask('0100', 5000);
    step('بسأله شو بيعرف', .28);
    for (let base = 0; base <= 0xA0; base += 0x20) {
      if (base) t = await this.ask('01' + base.toString(16).toUpperCase().padStart(2, '0'));
      for (const m of messages(t, this.protocol)) if (m.data[0] === 0x41 && m.data[1] === base) for (let i = 0; i < 32; i++) if (m.data[2 + (i >> 3)] & (128 >> (i & 7))) this.has.add((base + i + 1).toString(16).toUpperCase().padStart(2, '0'));
      if (!this.has.has((base + 0x20).toString(16).toUpperCase().padStart(2, '0'))) break;
    }
  }
  get car() { return this.protocol + [...this.has].filter(p => PIDS[p]).sort().join(''); }                                // which readings a car offers tells cars apart, so nobody's chassis number has to be read
  async fresh() {                                                                                                    // does the car still answer the way this reader was set up? The starter motor resets cheap readers: then set it up again. Throws 'car' or 'reader' when nobody answers
    if (!messages(await this.ask('0100', 2500), this.protocol).some(m => m.data[0] === 0x41 && m.data[1] === 0)) await this.wake();
  }
  async read(pid) { return this.has.has(pid) ? value(await this.ask('01' + pid), pid, this.protocol) : null; }
  async watch(pids, seconds = 8, step = () => {}, clock = () => Date.now()/1000) {                                    // the same readings again and again for a few seconds: lowest, average, highest, and apart for idling and for raised revs
    const t0 = clock(), rounds = [], mean = a => a.reduce((x, y) => x + y)/a.length; pids = pids.filter(p => PIDS[p] && this.has.has(p)); const all = pids.includes('0C') || !this.has.has('0C') ? pids : pids.concat('0C');
    while (pids.length && clock() - t0 < seconds) { const r = {}; for (const p of all) { const v = await this.read(p); if (v !== null) r[p] = v; } rounds.push(r); step(Math.min(1, (clock() - t0)/seconds), r); }
    return pids.map(pid => {
      const of = f => rounds.filter(r => r[pid] !== undefined && f(r)).map(r => r[pid]), a = of(() => true), idle = of(r => r['0C'] > 400 && r['0C'] < 1200), fast = of(r => r['0C'] >= 2000);
      return a.length ? { pid, n: a.length, low: Math.min(...a), mean: mean(a), high: Math.max(...a), ...(pid !== '0C' && idle.length > 2 && fast.length > 2 ? { idle: mean(idle), fast: mean(fast) } : {}) } : null;
    }).filter(Boolean);
  }
  async scan(step = () => {}) {
    const s = { when: new Date().toISOString(), values: {}, then: {} }, P = this.protocol;
    step('بقرأ الأعطال', .40);
    s.stored = codes(await this.ask('03', 5000), 3, P); s.pending = codes(await this.ask('07', 5000), 7, P).filter(c => !s.stored.includes(c)); s.permanent = codes(await this.ask('0A', 5000), 10, P);
    s.monitor = monitor(await this.ask('0101'), P);
    const v = parseFloat((await this.ask('ATRV')).replace(/[^\d.]/g, '')); s.volts = v > 5 && v < 20 ? v : null;
    const want = Object.keys(PIDS).filter(p => this.has.has(p)); let i = 0;
    for (const p of want) { step('بقرأ ' + PIDS[p][0], .50 + .40*(i++/want.length)); const x = await this.read(p); if (x !== null) s.values[p] = x; }
    if (s.stored.length) for (const p of ['0C', '0D', '05', '04']) if (this.has.has(p)) { const x = value(await this.ask('02' + p + '00'), p, P, 2); if (x !== null) s.then[p] = x; }       // what the car noted at the moment of the fault
    step('خلصت', 1); return s;
  }
}

/* ---------- used car: were the faults wiped a short while ago? */
function wiped(s) {
  const km = s.values['31'], warm = s.values['30'], m = s.monitor || {};
  if (km === undefined && warm === undefined && !m.ok) return { state: 'unknown' };
  const near = (km !== undefined && km < 100) || (warm !== undefined && warm < 10), wait = m.ok && m.tests > 0 && m.waiting >= 2;
  return { state: near ? 'recent' : wait ? 'check' : 'fine', km, warm, waiting: m.waiting, tests: m.tests };
}

/* ---------- the report that goes to Claude, ChatGPT or Gemini. The chassis number is never read, so it can never leak. */
function report(s, info = {}, titles = {}, history = []) {
  const L = [], line = c => '- ' + c + (titles[c] ? ': ' + titles[c][0] : ''), day = d => new Date(d).toLocaleDateString('en-GB');
  L.push('هاي قراءات سيارتي من منفذ الفحص OBD2. اشرحلي ياها بالعربي البسيط، كأنك بتحكي مع حدا ما بيفهم بالسيارات.', '');
  L.push('السيارة: ' + (info.car || 'غير محدد')); if (info.feel) L.push('شو حاسس فيه: ' + info.feel);
  L.push('تاريخ الفحص: ' + day(s.when), 'لمبة المحرك: ' + (s.monitor.lamp ? 'ضاوية' : 'مش ضاوية'), '');
  L.push('الأعطال المسجّلة:', ...(s.stored.length ? s.stored.map(line) : ['- ولا عطل'])); if (s.pending.length) L.push('أعطال لسّا تحت المراقبة:', ...s.pending.map(line));
  if (Object.keys(s.then).length) L.push('القراءات لحظة تسجيل العطل:', ...Object.entries(s.then).map(([p, v]) => '- ' + PIDS[p][0] + ': ' + show(p, v) + ' ' + PIDS[p][1]));
  if (s.volts || Object.keys(s.values).length) L.push('', 'القراءات هلأ:'); if (s.volts) L.push('- فولت البطارية عند المنفذ: ' + s.volts.toFixed(1)); for (const [p, v] of Object.entries(s.values)) L.push('- ' + PIDS[p][0] + ': ' + show(p, v) + ' ' + PIDS[p][1]);
  const old = history.filter(h => h.when !== s.when).slice(-6);
  if (old.length) L.push('', 'قراءات قديمة لنفس السيارة:', ...old.map(h => '- ' + day(h.when) + ': بطارية ' + (h.volts ? h.volts.toFixed(1) : '--') + ' فولت' + (h.rest ? ' والمحرك طافي' : '') + '، حرارة ' + (h.temp ?? '--') + '°، تعديل البنزين الطويل ' + (h.trim ?? '--') + '%، أعطال: ' + (h.codes.join('، ') || 'ولا عطل')));
  L.push('', 'المطلوب:', '1. شو المشكلة بجملة وحدة؟', '2. شو أرخص وأسهل إشي أتأكد منه بنفسي أول؟', '3. بقدر أضل أسوقها، ولا لازم أوقف؟', '4. شو أسأل الميكانيكي حتى ما أغيّر قطعة سليمة؟');
  if (old.length) L.push('5. قارن مع القراءات القديمة: في إشي عم يتغيّر ولازم أنتبهله؟');
  L.push('', 'إذا في أكتر من احتمال رتّبهم من الأكثر احتمالًا، وإذا مش متأكد احكيلي بصراحة.'); return L.join('\n');
}
const watched = rows => rows.map(r => '- ' + PIDS[r.pid][0] + ' (' + PIDS[r.pid][1] + '): أقل ' + show(r.pid, r.low) + '، متوسط ' + show(r.pid, r.mean) + '، أعلى ' + show(r.pid, r.high) + (r.idle === undefined ? '' : '. عالواقف ' + show(r.pid, r.idle) + '، وفوق 2000 لفّة ' + show(r.pid, r.fast))).join('\n');
const api = { watched, allowed, messages, problem, codes, code, PIDS, value, show, monitor, Reader, wiped, report };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OBD = api;
})(typeof window !== 'undefined' ? window : globalThis);
