/* node test/core.test.js   checks the reading code against answers whose meaning is known */
const A = require('assert'), O = require('../app/src/main/assets/obd.js'), { SimCar } = require('../app/src/main/assets/sim.js');
let n = 0; const ok = (name, a, b) => { A.deepStrictEqual(a, b, name); n++; };
// fault codes: all four families, one and many, CAN 11 bit, CAN 29 bit, and an older car
ok('one code', O.codes('7E804430104570000 \r>', 3, 6), ['P0457']);
ok('no code', O.codes('7E8024300\r7E9024300\r>', 3, 6), []);
ok('four codes in pieces', O.codes('7E8100A430401330171\r7E82103000457000000\r\r>', 3, 6), ['P0133', 'P0171', 'P0300', 'P0457']);
ok('two computers mixed', O.codes('7E8100A430401330171\r7E9044301070000\r7E82103000457000000\r>', 3, 6), ['P0700', 'P0133', 'P0171', 'P0300', 'P0457']);
ok('a lost piece gives nothing', O.codes('7E8100A430401330171\r7E82203000457000000\r>', 3, 6), []);
ok('29 bit', O.codes('18DAF1100443010420AAAAAA\r>', 3, 7), ['P0420']);
ok('older car', O.codes('486B104304200171000089\r486B10430300000000001C\r>', 3, 3), ['P0420', 'P0171', 'P0300']);
ok('families', [O.code(0x04, 0x57), O.code(0x41, 0x23), O.code(0x92, 0x34), O.code(0xC1, 0x00), O.code(0x0A, 0x80)], ['P0457', 'C0123', 'B1234', 'U0100', 'P0A80']);
ok('spaces and searching', O.codes('SEARCHING...\r7E8 04 43 01 04 57 00 00 00\r\r>', 3, 6), ['P0457']);
// readings, checked by hand with the published formulas
ok('rpm 1726', O.value('7E804410C1AF8', '0C', 6), 1726); ok('coolant 83', O.value('7E80341057B', '05', 6), 83); ok('volts', O.value('7E804414236B0', '42', 6), 14); ok('fuel', Math.round(O.value('7E803412F80', '2F', 6)), 50);
ok('trim 0', O.value('7E803410780', '07', 6), 0); ok('older car rpm', O.value('486B10410C1AF8C5', '0C', 3), 1726); ok('freeze frame', O.value('7E805420C001AF8', '0C', 6, 2), 1726);
ok('wrong answer is refused', O.value('7E803410D28', '0C', 6), null);
ok('lamp on, 2 faults', (({ lamp, count }) => ({ lamp, count }))(O.monitor('7E806410182076504', 6)), { lamp: true, count: 2 });
ok('problems', ['UNABLE TO CONNECT', 'NO DATA', '?', 'CAN ERROR', '7E803410D28'].map(O.problem), ['car', 'nodata', 'unknown', 'car', '']);
// only reading commands may pass
for (const c of ['04', '08', '0801', '10', '1003', '11', '1101', '14FFFFFF', '22F190', '27', '2701', '2E', '2EF190', '2F', '31', '3101FF00', '34', '3E00', 'ATSH7E0', 'ATMA', 'ATPP', 'ATWS', 'ATCRA', '0902', '03\r04', 'AT SP0\r04', '', '0104 ', '01041']) ok('blocked ' + JSON.stringify(c), O.allowed(c), false);
for (const c of ['ATZ', 'ATE0', 'ATH1', 'ATSP0', 'ATRV', '0100', '010C', '03', '07', '0A', '020C00']) ok('allowed ' + c, O.allowed(c), true);
// whole conversations with the pretend cars
(async () => {
  const run = async k => { let t = 0; const car = new SimCar(k, () => t), sent = [], r = new O.Reader(async c => { t += .05; sent.push(c); return car.answer(c) + '\r\r>'; }); await r.wake(); const s = await r.scan(); A(sent.every(O.allowed)); return { r, s, sent }; };
  let { r, s, sent } = await run('cap'); ok('cap stored', s.stored, ['P0457']); ok('cap lamp', [s.monitor.lamp, s.monitor.count], [true, 1]); ok('protocol', r.protocol, 6); A(Math.abs(s.values['05'] - 88) < 3 && Math.abs(s.volts - 13.9) < .01 && Math.abs(s.values['2F'] - 38) < 1 && s.values['0C'] > 700, 'values'); ok('freeze', [s.then['0C'], s.then['0D']], [1850, 62]); ok('cap was not wiped', O.wiped(s).state, 'fine');
  ({ s } = await run('used')); ok('used', [s.stored, s.pending, O.wiped(s).state, O.wiped(s).km], [[], ['P0420'], 'recent', 12]); ({ s } = await run('shake')); ok('three codes', [s.stored, s.pending], [['P0301', 'P0171', 'P0300'], ['P0420']]); A(s.values['07'] > 15); ({ s } = await run('fine')); ok('fine', [s.stored, s.pending, s.monitor.lamp, O.wiped(s).state], [[], [], false, 'fine']);
  const rep = O.report((await run('cap')).s, { car: 'هايبرد 2015' }, { P0457: ['تهريب بخار البنزين'] }, [{ when: '2026-11-01T00:00:00Z', volts: 12.6, temp: 88, trim: 2, codes: [] }]); A(rep.includes('P0457: تهريب بخار البنزين') && rep.includes('01/11/2026') && rep.includes('قارن'), 'report'); n++;
  // a car that is switched off, and a reader that is not there
  for (const [name, ans, why] of [['car off', c => c === '0100' ? 'SEARCHING...\rUNABLE TO CONNECT' : c === 'ATZ' ? 'ELM327 v1.5' : 'OK', 'car'], ['nobody there', () => 'TIMEOUT', 'reader']]) { let e = ''; try { await new O.Reader(async c => ans(c) + '\r\r>').wake(); } catch (x) { e = x.message; } ok(name, e, why); }
  await A.rejects(() => new O.Reader(async () => '').ask('04')); n++;
  { const m = (...p) => { const q = new O.Reader(async () => ''); q.has = new Set(p); return q.car; }; ok('the same car, asked in another order', m('0C', '05', '20') === m('20', '05', '0C'), true); ok('another car', m('0C', '05') === m('0C', '05', '5B'), false); }
  // the starter motor resets the reader in the middle, the switch is turned off, and the connection breaks: always through the pretend reader on this computer
  {
    const x = await require('./reader_server.js').start('cap', 0), k = require('net').connect(x.port, '127.0.0.1'); let got = '', bell = () => {}; k.on('error', () => {}); k.on('close', () => { k.gone = true; bell(); }); k.on('data', d => { got += d; bell(); });
    const say = c => new Promise((y, no) => { got = ''; bell = () => { if (k.gone) no(new Error('closed')); else if (got.includes('>')) y(got.slice(0, got.indexOf('>'))); }; if (k.gone) return no(new Error('closed')); k.write(c + '\r'); }), pause = () => new Promise(z => setTimeout(z, 60));
    r = new O.Reader(say); await r.wake(); A(await r.read('0C') > 700); n++;
    let from = x.log.length; await r.fresh(); ok('nothing to repair: one question', x.log.slice(from), ['0100']);
    x.happen('reset'); await pause(); ok('after a reset the numbers cannot be read', await r.read('0C'), null); from = x.log.length; await r.fresh(); A(x.log.slice(from).includes('ATH1') && await r.read('0C') > 700); n++;
    x.happen('off'); ok('switched off', await r.read('0C'), null); await A.rejects(() => r.fresh(), /^Error: car$/); n++; x.happen('on'); await r.fresh(); A(await r.read('05') > 80); n++;
    x.happen('drop'); await pause(); await A.rejects(() => r.fresh(), /closed/); n++; x.server.close();
  }
  console.log('core: ' + n + ' checks passed, ' + sent.length + ' commands in one full scan');
})().catch(e => { console.error(e); process.exit(1); });
