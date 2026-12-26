/* node test/link.test.js <java folder> <compiled classes>   the app's JavaScript talks through the app's own Java line, over a real network socket, to a pretend reader */
const { spawn } = require('child_process'), readline = require('readline'), A = require('assert'), O = require('../app/src/main/assets/obd.js'), { start } = require('./reader_server.js');
const [java, classes] = process.argv.slice(2);
async function through(kind, work) {
  const { server, port, log } = await start(kind, 0), p = spawn(java + '/bin/java', ['-cp', classes, 'com.codealnaja7.sayyarti.LinkTest', String(port)]), q = []; p.stderr.on('data', d => process.stderr.write(d));
  readline.createInterface({ input: p.stdout }).on('line', l => { const [y, n] = q.shift(); l[0] === '+' ? y(l.slice(1).replace(/\\r/g, '\r')) : n(new Error(l.slice(1))); });
  const ask = (c, ms) => new Promise((y, n) => { q.push([y, n]); p.stdin.write(c + ' ' + ms + '\n'); }); try { return await work(ask, log); } finally { p.stdin.end(); server.close(); }
}
(async () => {
  const t0 = Date.now(), one = k => through(k, async (ask, log) => { const r = new O.Reader(ask); await r.wake(); const s = await r.scan(); A(log.every(O.allowed), 'a command that does not read reached the car'); return { s, n: log.length }; });
  const [cap, shake] = await Promise.all([one('cap'), one('shake')]);
  A.deepStrictEqual(cap.s.stored, ['P0457']); A.deepStrictEqual(shake.s.stored, ['P0301', 'P0171', 'P0300']); A.deepStrictEqual(shake.s.pending, ['P0420']); A(Math.abs(cap.s.volts - 13.9) < .01 && Object.keys(cap.s.values).length > 14);
  await through('cap', async ask => {                                                                                // a command that hangs is stopped, and its late answer is not taken for the next one
    await ask('ATE0', 3000); await ask('ATH1', 3000); const t = Date.now(); let e = ''; try { await ask('01FF', 700); } catch (x) { e = x.message; } A.strictEqual(e, 'silent'); A(Date.now() - t < 2500, 'waited too long');
    A.strictEqual(O.value(await ask('0105', 3000), '05', 6) > 80, true); await A.rejects(ask('04', 1000), /blocked/); A(/41/.test(await ask('010C', 3000)));
  });
  console.log('link: two whole scans through Java and a real socket, ' + cap.n + ' and ' + shake.n + ' commands, plus a hanging command, in ' + ((Date.now() - t0)/1000).toFixed(1) + ' s');
})().catch(e => { console.error(e); process.exit(1); });
