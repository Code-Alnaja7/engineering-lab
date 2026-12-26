/* pc.js: the Windows side. Sayyarti.exe runs beside this window and does what a web page may not do. The screens (app.js) use it exactly like the Android side. */
'use strict';
(() => {
  const meta = n => document.querySelector('meta[name=' + n + ']').content, pass = { 'X-Sayyarti': meta('pass') }; let keys = meta('keys');
  const post = (name, a) => fetch('/do', { method: 'POST', headers: { ...pass, 'Content-Type': 'application/json' }, body: JSON.stringify([name, ...a.map(String)]) }).then(r => { if (!r.ok) throw new Error('closed'); return r.json(); });
  const job = name => (id, ...a) => { post(name, a).then(async r => { if (name === 'aiKey') keys = (await post('aiState', [])).text; return r; }).then(r => nativeDone(id, r.ok, r.text), () => nativeDone(id, false, 'closed')); };       // the answer comes through nativeDone(id, ok, text), as on Android
  const now = name => (...a) => { post(name, a).catch(() => {}); };
  window.Native = {
    pc: true, connectWifi: job('connectWifi'), paired: job('paired'), connectBluetooth: job('connectSerial'), ask: job('ask'), close: now('close'),
    ai: job('ai'), aiKey: job('aiKey'), aiState: () => keys, aiPage: now('aiPage'), settings: now('settings'), copy: t => navigator.clipboard.writeText(t),
    share: t => navigator.clipboard.writeText(t).then(() => { toast('انتسخ. الصقه هناك بـ Ctrl+V'); setTimeout(() => now('aiSite')(who), 700); }, () => toast('ما انتسخ. افتح «شوف التقرير» وانسخه')),
  };
  /* this request stays open as long as the window does. When it ends, the program closes itself */
  const stay = () => fetch('/alive', { headers: pass }).then(r => r.text()).catch(() => {}).then(() => setTimeout(stay, 700)); stay();
})();
