/* app.js: the screens. Reading the car is in obd.js, the fault texts in codes.js, the pretend cars in sim.js.
   window.Native is the Android side (Bridge.java) the Windows side (pc.js and Sayyarti.exe) or the laptop page (web.js). Without any of them only the pretend cars and typed codes work. */
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, sleep = ms => new Promise(r => setTimeout(r, ms));
const CAR = `<svg viewBox="0 0 320 226" aria-hidden="true"><defs><linearGradient id="g1" x2="0" y2="1"><stop stop-color="#7CF3CB"/><stop offset="1" stop-color="#1FA97C"/></linearGradient><linearGradient id="g2" x2="0" y2="1"><stop stop-color="#1D4B45"/><stop offset="1" stop-color="#0A211D"/></linearGradient></defs><ellipse cx="160" cy="209" rx="128" ry="11" fill="#010B0899"/><rect x="58" y="164" width="42" height="44" rx="13" fill="#0B1412"/><rect x="220" y="164" width="42" height="44" rx="13" fill="#0B1412"/>
<g class="body"><path d="M68 102C80 42 96 22 160 22s80 20 92 80z" fill="url(#g1)"/><path d="M86 98c9-44 20-58 74-58s65 14 74 58z" fill="url(#g2)"/><path d="M112 92c5-27 13-38 34-42" stroke="#ffffff30" stroke-width="7" stroke-linecap="round" fill="none"/><ellipse cx="50" cy="96" rx="17" ry="12" fill="#2BBE8D"/><ellipse cx="270" cy="96" rx="17" ry="12" fill="#2BBE8D"/><rect x="38" y="90" width="244" height="100" rx="42" fill="url(#g1)"/><rect x="38" y="90" width="244" height="22" rx="11" fill="#ffffff26"/><rect x="54" y="108" width="212" height="58" rx="29" fill="#06130F"/><rect x="122" y="172" width="76" height="17" rx="5" fill="#F3FBF7"/><text x="160" y="182.6" font-size="11" font-weight="800" text-anchor="middle" fill="#0B2D23" font-family="Alexandria">سيارتي</text>
<g class="open"><circle cx="96" cy="137" r="21" fill="#F3FBF7"/><circle cx="224" cy="137" r="21" fill="#F3FBF7"/><g class="pupil"><circle cx="99" cy="138" r="11" fill="#06251D"/><circle cx="221" cy="138" r="11" fill="#06251D"/><circle cx="103" cy="133" r="4" fill="#fff"/><circle cx="225" cy="133" r="4" fill="#fff"/></g></g><g class="lid led"><path d="M78 138q18 13 36 0M206 138q18 13 36 0"/></g><g class="arc led"><path d="M78 144q18-24 36 0M206 144q18-24 36 0"/></g><g class="brow led" style="stroke:#FFC043"><path d="M78 118l30-9M242 118l-30-9"/></g><path class="smile led" d="M138 137q22 21 44 0"/><path class="sad led" d="M140 151q20-17 40 0"/><ellipse class="oh led" cx="160" cy="143" rx="10" ry="9"/></g></svg>`;
$$('[data-car]').forEach((e, i) => e.innerHTML = CAR.replace(/(id="|url\(#)(g[12])/g, '$1$2-' + i));                                    // every picture needs its own colour names, or the hidden first one empties the others
const mood = m => $('#face').className = 'car ' + m, toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1900); };

/* ---------- the Android or Windows side */
const N = window.Native, PC = !!(N && N.pc), wait = {}; let seq = 0;
const broad = window.matchMedia ? matchMedia('(min-width: 880px)') : { matches: false }, wide = () => broad.matches;         // a laptop window or a tablet lying down: the faults stay beside the readings
window.nativeDone = (id, ok, text) => { const w = wait[id]; delete wait[id]; if (w) ok ? w[0](text) : w[1](new Error(text)); };
const call = (name, ...a) => new Promise((y, n) => { const id = ++seq; wait[id] = [y, n]; N[name](id, ...a); });

/* ---------- moving between screens */
let S = null, reader = null, how = '', last = null, reopen = null, live = 0, tab = 'faults', at = 'home';
function go(id) { $$('section').forEach(e => e.classList.toggle('on', e.id === id)); $('#back').hidden = id === 'home'; $('#foot').hidden = id !== 'result'; $('#bar').hidden = id !== 'chat'; $('main').scrollTop = 0; at = id; if (id !== 'chat') talk++; if (id === 'ask') choose(); if (id === 'key') keyScreen(); if (id === 'result') show(tab); else live++; if (id === 'home') { end(); $('#mode').hidden = true; } }
function end() { live++; reader = null; if (N && how !== 'sim') try { N.close(); } catch (e) {} }
window.appBack = () => { if (at === 'home') return false; go({ chat: 'ask', key: 'ask', ask: 'result' }[at] || 'home'); return true; };
$('#back').onclick = () => appBack();
$$('[data-go]').forEach(b => b.onclick = () => { const k = b.dataset.go; if ((k === 'wifi' || k === 'bt') && !N) return toast('هاي بتشتغل من التطبيق نفسه'); go(k); });

/* ---------- connecting */
const WHY = { vpn: ['الـ VPN مانع الاتصال', ['سكّر الـ VPN، واكبس «جرّب كمان مرة».', 'لما تخلّص قراءة، رجّع شغّله.']], car: ['السيارة ما ردّت', ['افتح السويتش، أو شغّل المحرك.', 'السيارات الكهربا الصافية غالبًا ما بتعطي هاي القراءات.', 'بعض السيارات القديمة ما فيها OBD2.']], reader: ['القطعة ما ردّت', ['اسحبها واشبكها كمان مرة منيح.', 'سكّر أي تطبيق فحص تاني شابك عليها.', 'جرّب تشبك الموبايل عليها من الإعدادات من جديد.']], connect: ['ما قدرت أشبك على القطعة', ['تأكد إنه الموبايل شابك على القطعة من الإعدادات.', 'قرّب الموبايل عليها، وسكّر أي تطبيق فحص تاني.', 'إذا سألك الموبايل «ما في إنترنت، تضل؟» اختار نعم.']], bluetooth: ['ما قدرت أشبك على القطعة', ['تأكد إنها مضافة بإعدادات البلوتوث، واسمها مبيّن بالقائمة.', 'قرّب الموبايل من القطعة، وسكّر أي تطبيق فحص تاني.', 'اسحبها من السيارة واشبكها كمان مرة، وجرّب.']] };
const step = (t, p) => { $('#what').textContent = t; $('#pc').textContent = Math.round(p*100) + '%'; $('#arc').style.strokeDasharray = p*100 + ' 100'; };
async function start(kind, open, ask) {
  last = () => start(kind, open, ask); reopen = open; how = kind; step('بشبك على القطعة', .02); go('load'); const me = ++live;
  try {
    try { await open(); } catch (e) { throw new Error(e.message === 'vpn' ? 'vpn' : 'connect'); }
    const r = new OBD.Reader(ask); await r.wake(step); const s = await r.scan(step); if (me !== live) return; reader = r; s.mark = r.car; await sleep(350); finish(s);
  } catch (e) { if (me !== live) return; const [t, w] = WHY[e.message === 'connect' && kind === 'bluetooth' ? kind : e.message] || WHY.reader; $('#failt').textContent = t; $('#failw').replaceChildren(...w.map(x => el('li', '', x))); if (N && kind !== 'sim') try { N.close(); } catch (x) {} go('fail'); }
}
$('#again').onclick = () => last && last();
const nativeAsk = (c, ms) => call('ask', c, ms);
$('#openwifi').onclick = () => N.settings('wifi'); $('#openbt').onclick = () => N.settings('bluetooth');
$('#gowifi').onclick = () => start('wifi', () => call('connectWifi', $('#host').value.trim(), +$('#port').value || 35000), nativeAsk);
$('#listbt').onclick = async () => {
  if (N.pick) { let which = 'new'; return start('bluetooth', () => { const w = which; which = 'same'; return call('connectBluetooth', w); }, nativeAsk); }      // the laptop page: the browser shows the list itself
  try { const d = JSON.parse(await call('paired')), likely = x => x.cable || /OBD|ELM|V-?LINK|SCAN/i.test(x.name); d.sort((a, b) => likely(b) - likely(a)); $('#devices').replaceChildren(...d.map(x => { const b = el('button'); b.append(el('b', '', x.name || 'بدون اسم'), el('small', '', likely(x) ? 'غالبًا هاي القطعة' : 'جهاز تاني')); b.onclick = () => start('bluetooth', () => call('connectBluetooth', x.address), nativeAsk); return b; })); if (!d.length) toast('اعمل اقتران مع القطعة أول'); } catch (e) { toast('بدنا إذن البلوتوث، وشغّل البلوتوث'); }
};
$$('[data-sim]').forEach(b => b.onclick = () => { const car = new SIM.SimCar(b.dataset.sim); SIM.kind = b.dataset.sim; $('#mode').hidden = false; $('#mode').textContent = 'تجربة'; start('sim', async () => {}, async c => { await sleep(38); return car.answer(c) + '\r\r>'; }); });
$('#gocode').onclick = () => { const c = $('#typed').value.trim().toUpperCase(); if (!CODES.valid(c)) return $('#codeerr').textContent = 'الكود حرف و4 خانات، مثل P0457'; $('#codeerr').textContent = ''; how = 'typed'; finish({ when: new Date().toISOString(), stored: [c], pending: [], permanent: [], values: {}, then: {}, volts: null, monitor: { lamp: true, count: 1, ok: false } }); };
$('#typed').onkeydown = e => { if (e.key === 'Enter') $('#gocode').click(); };

/* ---------- the notebook: one short line per check, kept only on this phone, and every car's lines apart: a car you may buy must not get the history of your own */
const HIST = 'history', notes = () => { try { return JSON.parse(localStorage.getItem(HIST)) || []; } catch (e) { return []; } };
const history_ = () => how === 'sim' ? (S && S.stored.includes('P0457') ? [[-122, 12.6], [-91, 12.5], [-61, 12.3], [-30, 12.1]].map(([d, v], i) => ({ when: new Date(Date.now() + d*864e5).toISOString(), rest: v, volts: v, temp: 88, trim: 2, codes: [] })) : []) : how === 'typed' || !S ? [] : notes().filter(h => h.mark === S.mark);
function remember(s) { if (how === 'sim' || how === 'typed') return; const r = Math.round, all = notes(), mine = all.filter(h => h.mark === s.mark); mine.push({ mark: s.mark, when: s.when, volts: s.volts, rest: s.values['0C'] ? null : s.volts, temp: s.values['05'] === undefined ? null : r(s.values['05']), trim: s.values['07'] === undefined ? null : r(s.values['07']), codes: s.stored }); try { localStorage.setItem(HIST, JSON.stringify(all.filter(h => h.mark !== s.mark).concat(mine.slice(-36)).slice(-400))); } catch (e) {} }

/* ---------- results */
const URGENT = { 1: 'مش مستعجل', 2: 'افحصه قريب', 3: 'لا تكمّل سواقة' };
function fault(c, waiting) { const [t, u, first] = CODES.explain(c), b = el('div', 'fault' + (waiting ? ' wait' : '')), top = el('div', 'top'); top.append(el('b', '', c), el('span', 'tagc u' + u, waiting ? 'تحت المراقبة' : URGENT[u])); const p = el('p', '', ''); p.append(el('b', '', 'أول إشي'), document.createTextNode(first)); b.append(top, el('h3', '', t), p); return b; }
function finish(s) {
  S = s; remember(s); const n = s.stored.length, bad = Math.max(0, ...s.stored.map(c => CODES.explain(c)[1]));
  mood(n ? 'worry' : s.pending.length ? 'think' : 'happy'); $('#says').textContent = n === 1 ? (how === 'typed' ? 'هاد معنى الكود.' : 'عندي عطل واحد مسجّل. اسمعني:') : n === 2 ? 'عندي عطلين مسجّلين. اسمعني:' : n ? 'عندي ' + n + ' أعطال مسجّلة. اسمعني:' : s.pending.length ? 'ما في عطل مسجّل، بس في إشي مراقبه.' : 'ما عندي ولا عطل مسجّل.';
  $('#faults').replaceChildren(...s.stored.map(c => fault(c)), ...s.pending.map(c => fault(c, true))); if (!n && !s.pending.length) $('#faults').append(el('p', 'note', 'هاد عن كمبيوتر المحرك. إذا حاسس بإشي غريب، افحصها كمان مرة وهي شغّالة.')); if (bad === 3) $('#says').textContent = 'هاد مهم: لا تكمّل سواقة قبل ما ينفحص.';
  if (how !== 'sim') { $('#mode').hidden = how === 'typed'; $('#mode').textContent = 'قراءة بس'; } used(); draw(); $('nav').hidden = how === 'typed'; $('#result').classList.toggle('one', how === 'typed'); tab = 'faults'; go('result');
}
function show(t) { if (t === 'faults' && wide()) t = 'live'; tab = t; $$('.tab').forEach(e => e.classList.toggle('on', e.id === 't-' + t)); $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); $('main').scrollTop = 0; live++; if (t === 'live') loop(live); }
$$('nav button').forEach(b => b.onclick = () => show(b.dataset.tab)); broad.onchange = () => { if (at === 'result') show(tab); };

/* ---------- live readings */
const TOP = { '0C': 7000, '0D': 200 }, FULL = { '05': 130, '42': 16, '2F': 100, '5B': 100, '04': 100, '11': 100, '0F': 90, '5C': 150 }, HOT = { '05': v => v > 108, '42': v => v < 11.8 || v > 15.2, '2F': v => v < 12 };
function draw() {
  const has = p => S.values[p] !== undefined;
  $('#dials').replaceChildren(...Object.keys(TOP).filter(has).map(p => { const d = el('div', 'dial'); d.id = 'v' + p; d.innerHTML = '<div class="g"><svg viewBox="0 0 160 132"><path class="tr" pathLength="100" d="M37 123A60 60 0 1 1 123 123"/><path class="va" pathLength="100" d="M37 123A60 60 0 1 1 123 123" stroke-dasharray="0 100"/></svg><b></b></div>'; d.append(el('small', '', OBD.PIDS[p][0]), el('small', '', OBD.PIDS[p][1])); return d; }));
  $('#cards').replaceChildren(...['05', '42', '2F', '5B', '04', '11', '0F', '46', '5C', '07', '10', '5E'].filter(has).map(p => { const c = el('div', 'cell'); c.id = 'v' + p; const l = el('div'), u = OBD.PIDS[p][1]; l.append(el('b'), el('u', /^[%°]$/.test(u) ? 'tight' : '', u)); if (/^[%°]$/.test(u)) l.className = 'ltr'; c.append(el('small', '', OBD.PIDS[p][0]), l); if (FULL[p]) { const b = el('div', 'bar'); b.append(el('i')); c.append(b); } return c; }));
  for (const p in S.values) put(p, S.values[p]); notebook();
}
function put(p, v) { const e = document.getElementById('v' + p); if (!e || v === null) return; S.values[p] = v; e.querySelector('b').textContent = OBD.show(p, v); if (TOP[p]) e.querySelector('.va').setAttribute('stroke-dasharray', Math.max(.01, Math.min(100, v/TOP[p]*100)) + ' 100'); else { const i = e.querySelector('i'); if (i) i.style.width = Math.max(2, Math.min(100, v/FULL[p]*100)) + '%'; e.classList.toggle('hot', !!(HOT[p] && HOT[p](v))); } }
/* a number that stands still must never look alive: after a few silent seconds the page says so, and tries by itself to bring the car back */
const GONE = { wait: ['القراءات وقفت', 'بجرّب أرجّعها. الأرقام اللي تحت قديمة.'], car: ['السيارة ما ردّت', 'الأرقام اللي تحت قديمة. إذا السويتش مسكّر، افتحه.'], reader: ['انقطع الاتصال مع القطعة', 'الأرقام اللي تحت قديمة.'] };
function gone(why) { const g = GONE[why]; $('#t-live').classList.toggle('old', !!g); $('#gone').hidden = !g; $('#rejoin').hidden = why === 'wait'; if (g) { $('#gone b').textContent = g[0]; $('#gone p').textContent = g[1]; } }
$('#rejoin').onclick = () => { end(); if (last) last(); };
async function loop(me) {
  const slow = $$('.cell').map(e => e.id.slice(1)), quick = Object.keys(TOP).filter(p => S.values[p] !== undefined), still = () => !!reader && me === live; let i = 0, heard = Date.now(), tried = false; gone('');
  while (still()) {
    for (const p of quick.concat(slow.length ? slow[i++ % slow.length] : [])) {
      let v = null, cut = false; try { v = await reader.read(p); } catch (e) { cut = true; } if (!still()) return;
      if (v !== null) { put(p, v); heard = Date.now(); if (tried) { tried = false; gone(''); } continue; }
      if (!cut && Date.now() - heard < 2500) continue;                                                             // one reading that is missing now and then is normal
      if (tried) return gone(cut ? 'reader' : 'car');
      gone('wait'); const why = await awake(still); if (!still()) return; if (why) return gone(why); tried = true; heard = Date.now();
    }
    await sleep(how === 'sim' ? 30 : 5);
  }
}
function notebook() {
  const h = history_().filter(x => x.rest).slice(-6), box = $('#log'); box.replaceChildren(); if (h.length < 2) return; const W = 320, X = i => W - 34 - i*(W - 68)/(h.length - 1), lo = Math.min(11.8, ...h.map(x => x.rest)), hi = Math.max(12.8, ...h.map(x => x.rest)), Y = v => 26 + 56*(hi - v)/(hi - lo), d = el('div', 'logbox'); d.append(el('h3', '', 'البطارية والمحرك طافي' + (how === 'sim' ? ' (مثال)' : '')));
  d.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 ${W} 112"><polyline points="${h.map((x, i) => X(i) + ',' + Y(x.rest)).join(' ')}" fill="none" stroke="#FFC043" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${h.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x.rest)}" r="6" fill="${x.rest < 12.2 ? '#FF8A73' : '#6BE9BE'}"/><text class="v" x="${X(i)}" y="${Y(x.rest) - 12}">${x.rest.toFixed(1)}</text><text x="${X(i)}" y="108">${new Date(x.when).getMonth() + 1}/${String(new Date(x.when).getFullYear()).slice(2)}</text>`).join('')}</svg>`); box.append(d);
}

/* ---------- buying a used car */
function used() {
  const w = OBD.wiped(S), v = el('div', 'verdict ' + w.state), rows = el('div', 'rows'), row = (a, b) => { const d = el('div'); d.append(el('span', '', a), el('b', '', b)); rows.append(d); };
  if (w.state === 'recent') v.append(w.km !== undefined ? el('b', '', Math.round(w.km) + ' كم') : el('b', '', Math.round(w.warm) + ' مرّات'), el('h2', '', 'الأعطال انمسحت قريب'), el('p', '', 'اسأل البيّاع ليش. ممكن مسح، وممكن بدّل البطارية.'));
  else if (w.state === 'check') v.append(el('h2', '', 'فحوصات السيارة لسّا ما خلصت'), el('p', '', 'خذها مشوار، وافحصها كمان مرة قبل ما تدفع.'));
  else if (w.state === 'fine') v.append(el('h2', '', 'ما في علامة على مسح قريب'), el('p', '', 'هاد عن كمبيوتر المحرك بس. البودي والقير بدهم فحص لحالهم.'));
  else v.append(el('h2', '', 'سيارتك ما بتعطي هاي المعلومة'), el('p', '', 'مش كل السيارات بتسجّلها.'));
  if (w.km !== undefined) row('المسافة من آخر مسح', Math.round(w.km) + ' كم'); if (w.warm !== undefined) row('مرّات التحمية بعد المسح', String(w.warm)); if (w.tests) row('فحوصات السيارة لنفسها', (w.tests - w.waiting) + ' من ' + w.tests); row('أعطال مسجّلة', String(S.stored.length)); row('أعطال تحت المراقبة', String(S.pending.length));
  $('#used').replaceChildren(v, rows, el('p', 'note', 'فكّ راس البطارية كمان بيمسح الأعطال، فالمسح لحاله مش دليل على غش.'));
}

/* ---------- asking an AI */
const MARK = { chatgpt: ['#7FE3C4', '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><path d="M12 8.2l3.3 1.9v3.8L12 15.8l-3.3-1.9v-3.8z"/>'], claude: ['#F0906A', '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/>'], gemini: ['#8FB4FF', '<path d="M12 2.5c.9 5.6 3.9 8.6 9.5 9.5-5.6.9-8.6 3.9-9.5 9.5-.9-5.6-3.9-8.6-9.5-9.5 5.6-.9 8.6-3.9 9.5-9.5z"/>'] };
const mark = w => '<svg viewBox="0 0 24 24" fill="none">' + MARK[w][1] + '</svg>', store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { return ''; } };
const direct = !!(N && N.ai), keys = () => { try { return JSON.parse(N.aiState()); } catch (e) { return {}; } }, modelOf = w => store('model.' + w) || AI.WHO[w].model;
const info = () => ({ car: $('#car').value.trim(), feel: $('#feel').value.trim() }), write = () => OBD.report(S, info(), CODES.CODES, history_());
let who = AI.WHO[store('who')] ? store('who') : 'claude', turns = [], talk = 0, saved = null;                          // saved: the stored example that a pretend car shows without a key

$('#ask-ai').onclick = () => { $('#car').value = $('#car').value || store('car'); go('ask'); };
function choose() {
  const k = keys(); $('#who').replaceChildren(...Object.keys(AI.WHO).map(w => { const b = el('button', w === who ? 'on' : ''); b.style.setProperty('--c', MARK[w][0]); b.innerHTML = mark(w); b.append(AI.WHO[w].name, el('small', k[w] ? 'ok' : '', k[w] ? 'مشبوك' : 'مش مشبوك')); b.onclick = () => { who = w; store('who', w); choose(); }; return b; }));
  const n = AI.WHO[who].name; $('#asknow span').textContent = k[who] ? 'اسأل ' + n + ' هلأ' : how === 'sim' && EXAMPLES[SIM.kind] ? 'شوف مثال محفوظ' : 'اشبك ' + n + ' بالتطبيق'; $('#net').hidden = how !== 'wifi'; $('#text').textContent = write();
}
$('#car').oninput = $('#feel').oninput = () => { store('car', $('#car').value); $('#text').textContent = write(); };
$('#asknow').onclick = () => { if (keys()[who]) begin(); else if (how === 'sim' && EXAMPLES[SIM.kind]) begin(EXAMPLES[SIM.kind]); else if (direct) go('key'); else toast('هاي بتشتغل من التطبيق نفسه'); };
$('#share').onclick = () => { const t = write(); if (N) N.share(t); else if (navigator.share) navigator.share({ text: t }).catch(() => {}); else $('#copy').click(); };
$('#copy').onclick = async () => { try { if (N) await N.copy(write()); else await navigator.clipboard.writeText(write()); toast('انتسخ. الصقه بأي ذكاء اصطناعي'); } catch (e) { toast('ما انتسخ. افتح «شوف التقرير» وانسخه'); } };

/* the key: typed once, given to Android, never kept or shown here again */
function keyScreen() {
  const w = AI.WHO[who], k = keys()[who]; $('#keyt').textContent = k ? w.name + ' مشبوك' : 'اشبك ' + w.name; $('#keyp').textContent = w.pay; $('#keyw').textContent = w.page; $('#nokey').hidden = !!k; $('#haskey').hidden = !k; $('#keyend').textContent = k || ''; $('#keyin').value = ''; $('#keyerr').textContent = '';
  const m = modelOf(who); let l = []; try { l = JSON.parse(store('models.' + who)) || []; } catch (e) {} $('#model').replaceChildren(...[...new Set([m, ...l])].map(x => { const o = el('option', '', x); o.value = x; return o; })); $('#model').value = m;
}
$('#model').onchange = () => store('model.' + who, $('#model').value); $('#keypage').onclick = () => N.aiPage(who); $('#keygo').onclick = () => go('ask');
$('#keydel').onclick = async () => { await call('aiKey', who, ''); store('models.' + who, '[]'); store('model.' + who, ''); keyScreen(); toast('انمسح المفتاح من موبايلك'); };
$('#keysave').onclick = async () => {
  const k = $('#keyin').value.trim(), w = who, bad = AI.wrongKey(w, k); if (bad) return $('#keyerr').textContent = bad; $('#keyerr').textContent = 'بجرّبه عند ' + AI.WHO[w].by; $('#keysave').disabled = true;
  try { await call('aiKey', w, k); const r = await send(w, 'models', '', ''); if (r.why === 'key') { await call('aiKey', w, ''); $('#keyerr').textContent = AI.say(w, 'key'); return; } if (r.json && !r.why) { const l = AI.models(w, r.json); store('models.' + w, JSON.stringify(l.slice(0, 40))); store('model.' + w, AI.pick(w, l, modelOf(w))); } if (r.why && r.why !== 'busy') toast(AI.say(w, r.why)); else toast(AI.WHO[w].name + ' مشبوك'); go('ask'); }
  catch (e) { $('#keyerr').textContent = 'ما انحفظ المفتاح على هاد الموبايل.'; } finally { $('#keyin').value = ''; $('#keysave').disabled = false; }
};
/* one question to the company; Android adds the key and gives back the status and the text */
async function send(w, what, model, text) { try { const r = JSON.parse(await call('ai', w, what, model, text)); let j = null; try { j = JSON.parse(r.body); } catch (e) {} return { json: j, why: r.status === 200 && j ? '' : AI.why(w, r.status, j) }; } catch (e) { return { why: 'net' }; } }

/* the conversation */
const box = $('#msgs'), down = () => { const m = $('main'); m.scrollTo({ top: m.scrollHeight, behavior: 'smooth' }); };
function rich(t, into) {                                                                                             // plain text to paragraphs and numbered lines; no HTML from outside is ever used
  let ol = null; const bold = (e, x) => x.split(/\*\*/).forEach((p, i) => p && e.append(i % 2 ? el('b', '', p) : p));
  for (const l of t.split('\n').map(x => x.trim()).filter(Boolean)) { const m = l.match(/^(?:(\d+)[.)\-]|[-*•])\s+(.*)$/); if (m) { if (!ol) into.append(ol = el('ol')); const li = el('li'); li.dataset.n = m[1] || ''; bold(li, m[2]); ol.append(li); } else { ol = null; const p = el('p'); bold(p, l.replace(/^#+\s*/, '')); into.append(p); } }
}
function bubble(side, text, note) {
  if (side === 'ai') { const by = el('div', 'by'); by.style.setProperty('--c', MARK[who][0]); by.innerHTML = mark(who); by.append(AI.WHO[who].name, el('small', '', note || '')); box.append(by); }
  const m = el('div', 'msg ' + side); if (side === 'me' && /\n/.test(text)) { const d = el('details'); d.append(el('summary', '', text.startsWith('القراءات') ? 'القراءات اللي طلبتها' : 'تقرير سيارتي'), el('p', '', text)); m.append(d); } else if (text) rich(text, m); box.append(m); down(); return m;
}
const canRead = () => reader && how !== 'typed' ? [...reader.has].filter(p => OBD.PIDS[p]) : [];
function begin(example) { turns = []; box.replaceChildren(); saved = example ? { left: example.slice() } : null; if (saved) who = 'claude'; go('chat'); tell(write()); }
async function tell(text) {
  const me = ++talk; turns.push({ role: 'user', content: text }); const mine = bubble('me', text); $('#chips').replaceChildren(); $('#send').disabled = true; const wait_ = bubble('ai', '', saved ? 'مثال محفوظ' : ''); wait_.innerHTML = '<div class="dots"><i></i><i></i><i></i></div><small class="slow">عم يقرأ التقرير. ممكن ياخذ لحد دقيقة.</small>'; let a, bad = '';
  if (saved) { await sleep(1500); a = { text: saved.left.shift() }; }
  else { const r = await send(who, 'chat', modelOf(who), JSON.stringify(AI.body(who, modelOf(who), AI.rules(OBD.PIDS, canRead()), turns))); if (r.why) bad = r.why; else { a = AI.read(who, r.json); if (a.refused || !a.text) bad = a.refused ? 'refused' : 'other'; } }
  if (me !== talk) return; wait_.replaceChildren(); $('#send').disabled = false;
  if (bad) { turns.pop(); wait_.className = 'msg bad'; rich(AI.say(who, bad), wait_); quick(bad === 'key' || bad === 'model' ? [['افتح شاشة المفتاح', () => go('key')]] : [['جرّب كمان مرة', () => { for (const e of [wait_, wait_.previousSibling, mine]) e.remove(); tell(text); }]]); return down(); }
  turns.push({ role: 'assistant', content: a.text }); const w = AI.wants(a.text, canRead()); rich(w.text + (a.cut ? '\n(انقطع الجواب لأنه طويل)' : ''), wait_); if (w.pids.length) more(w.pids); else follow(); if (w.pids.length) down(); else wait_.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
const quick = list => $('#chips').replaceChildren(...list.map(([t, f]) => { const b = el('button', '', t); b.onclick = f || (() => tell(t)); return b; }));
function follow() { if (saved) { $('#q').disabled = $('#send').disabled = true; $('#q').placeholder = 'هاد مثال محفوظ من Claude'; return quick(direct ? [['اشبك مفتاحك واسأل', () => go('key')]] : []); } $('#q').disabled = false; $('#q').placeholder = 'اسأله كمان'; quick([['بقدر أضل أسوقها؟'], ['شو أفحص بإيدي أول؟'], ['شو أسأل الميكانيكي؟'], ['اشرحلي أبسط']]); }
const SHORT = { '06': 'بنزين لحظي', '07': 'بنزين طويل', '0C': 'لفّات', '42': 'كهربا', '05': 'حرارة', '0D': 'سرعة', '04': 'حمل', '11': 'دعسة', '10': 'هوا', '0B': 'سحب', '0F': 'هوا داخل' };
/* the car went quiet: look after the reader's settings first, then after the connection itself (the laptop may have gone to another Wi-Fi to reach the AI). Gives '' when the car answers again, or who stayed silent */
async function awake(still) {
  if (!N || how === 'sim' || !reopen) return ''; const r = reader;
  try { await r.fresh(); return ''; } catch (e) { if (e.message === 'car' || !still()) return 'car'; }
  try { await reopen(); if (!still()) return 'car'; await r.wake(); return ''; } catch (e) { return e.message === 'car' ? 'car' : 'reader'; }
}
/* the AI asked the car something: the driver decides */
function more(pids) {
  const c = el('div', 'more'), b = el('button', 'big gold'), now = el('div', 'now'); b.append(el('span', '', 'اقرأهم من السيارة')); c.append(el('b', '', AI.WHO[who].name + ' بدّه يسأل السيارة'), el('p', '', pids.map(p => OBD.PIDS[p][0]).join('، ')), b); box.append(c); quick([]); if (saved) { $('#q').disabled = $('#send').disabled = true; $('#q').placeholder = 'هاد مثال محفوظ من Claude'; }
  b.onclick = async () => {
    const me = talk; b.disabled = true; const cells = pids.map(p => { const s = el('span', '', ''); s.append(el('i', '', '--'), SHORT[p] || OBD.PIDS[p][0]); now.append(s); return [p, s.firstChild]; }).slice(0, 4); c.insertBefore(now, b); while (now.children.length > 4) now.lastChild.remove(); down(); let rows = [];
    const why = await awake(() => me === talk); if (why) { if (me === talk) { now.remove(); now.replaceChildren(); b.disabled = false; b.firstChild.textContent = why === 'car' ? 'السيارة ما ردّت. جرّب كمان مرة' : PC && how === 'wifi' ? 'رجّع اللابتوب على واي فاي القطعة، واكبس كمان مرة' : 'القطعة ما ردّت. جرّب كمان مرة'; } return; }
    try { rows = await reader.watch(pids, 8, (k, r) => { b.firstChild.textContent = 'بقرأ ' + Math.round(k*100) + '%'; for (const [p, i] of cells) if (r[p] !== undefined) i.textContent = OBD.show(p, r[p]); }); } catch (e) {} if (me !== talk) return;
    if (!rows.length) { b.disabled = false; b.firstChild.textContent = 'السيارة ما ردّت. جرّب كمان مرة'; return; } b.remove(); tell('القراءات اللي طلبتها، خلال 8 ثواني:\n' + OBD.watched(rows));
  };
}
$('#send').onclick = () => { const t = $('#q').value.trim(); if (!t || $('#send').disabled) return; $('#q').value = ''; $('#q').style.height = ''; tell(t); };
if (PC) addEventListener('keydown', e => { if (e.key === 'Escape') appBack(); });
$('#q').onkeydown = e => { if (PC && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#send').click(); } }; $('#keyin').onkeydown = e => { if (e.key === 'Enter') $('#keysave').click(); };
$('#q').oninput = () => { $('#q').style.height = ''; $('#q').style.height = $('#q').scrollHeight + 'px'; };
