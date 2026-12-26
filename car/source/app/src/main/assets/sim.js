/* sim.js: a pretend car behind a pretend ELM327 reader. It answers with the same raw text a real reader sends,
   so "try without a car" runs through exactly the same code as a real car. */
(function (root) {
'use strict';
const h2 = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).toUpperCase().padStart(2, '0'), h4 = n => { n = Math.max(0, Math.min(65535, Math.round(n))); return h2(n >> 8) + h2(n & 255); };
const raw = c => { const n = 'PCBU'.indexOf(c[0]); return h2((n << 6) | (parseInt(c[1], 16) << 4) | parseInt(c[2], 16)) + c.slice(3); };
const CARS = {
  cap: { name: 'سيارة لمبتها ضاوية', stored: ['P0457'], pending: [], km: 1240, warm: 41, lampKm: 63, waiting: 1, volts: 13.9 },
  used: { name: 'سيارة معروضة للبيع', stored: [], pending: ['P0420'], km: 12, warm: 2, lampKm: 0, waiting: 5, volts: 14.1 },
  shake: { name: 'سيارة بترجّ', stored: ['P0301', 'P0171', 'P0300'], pending: ['P0420'], km: 3100, warm: 90, lampKm: 210, waiting: 0, volts: 12.1 },
  fine: { name: 'سيارة سليمة', stored: [], pending: [], km: 5200, warm: 120, lampKm: 0, waiting: 0, volts: 14.0 },
};
class SimCar {
  constructor(kind = 'cap', clock = () => Date.now()/1000) { this.car = CARS[kind]; this.clock = clock; this.t0 = clock(); }
  live() {
    const lean = this.car.stored.includes('P0171'), t = this.clock() - this.t0, rev = Math.max(0, Math.sin(t*.55 - 1))**2;                                    // now and then a foot on the pedal
    return { '04': h2((19 + 26*rev)*2.55), '05': h2(40 + 88 + 1.5*Math.sin(t*.2)), '06': h2(128 + 2*Math.sin(t) + (lean ? 9 - 26*rev : 0)), '07': h2(128 + (lean ? 24 : 3)), '0B': h2(34 + 40*rev), '0C': h4(4*(780 + 12*Math.sin(t*3) + 2100*rev)), '0D': h2(0),
      '0E': h2((10 + 14*rev + 64)*2), '0F': h2(40 + 24), '10': h4(100*(3.1 + 14*rev)), '11': h2((14 + 30*rev)*2.55), '1F': h4(320 + t), '21': h4(this.car.lampKm), '2F': h2(38*2.55), '30': h2(this.car.warm), '31': h4(this.car.km), '42': h4(1000*(this.car.volts + .05*Math.sin(t*1.7))), '46': h2(40 + 17), '4D': h4(this.car.lampKm*2) };
  }
  mask(base, all) { let b = [0, 0, 0, 0]; for (const p of all) { const i = parseInt(p, 16) - base - 1; if (i >= 0 && i < 32) b[i >> 3] |= 128 >> (i & 7); } return b.map(h2).join(''); }
  frame(ecu, hex) {                                                                                                  // ISO-TP: short answers in one frame, long ones in numbered pieces
    const n = hex.length/2; if (n <= 7) return ecu + h2(n) + hex.padEnd(14, '0');
    const out = [ecu + '1' + n.toString(16).toUpperCase().padStart(3, '0') + hex.slice(0, 12)]; for (let i = 12, k = 1; i < hex.length; i += 14, k = (k + 1) & 15) out.push(ecu + '2' + k.toString(16).toUpperCase() + hex.slice(i, i + 14).padEnd(14, '0')); return out.join('\r');
  }
  list(service, a) { return this.frame('7E8', h2(service + 64) + h2(a.length) + a.map(raw).join('')) + '\r' + this.frame('7E9', h2(service + 64) + '00'); }        // engine and gearbox computer both answer
  answer(c) {
    c = c.replace(/\s/g, '').toUpperCase();
    if (c === 'ATZ') return 'ELM327 v1.5'; if (c === 'ATRV') return this.car.volts.toFixed(1) + 'V'; if (c === 'ATDPN') return 'A6'; if (c.startsWith('AT')) return 'OK';
    const L = this.live(), all = Object.keys(L).concat('01', '20', '40');
    if (c === '03') return this.list(3, this.car.stored); if (c === '07') return this.list(7, this.car.pending); if (c === '0A') return this.list(10, this.car.stored);
    if (c === '0101') { const w = this.car.waiting; return this.frame('7E8', '4101' + h2((this.car.stored.length ? 128 : 0) + this.car.stored.length) + '07' + 'E5' + h2([0, 4, 5, 37, 101, 229][w] || 0)); }
    if (/^01[024]0$/.test(c)) { const b = parseInt(c.slice(2), 16); return (b ? '' : 'SEARCHING...\r') + this.frame('7E8', '41' + c.slice(2) + this.mask(b, all)) + (b ? '' : '\r' + this.frame('7E9', '410080000000')); }
    if (/^01/.test(c) && L[c.slice(2)]) return this.frame('7E8', '41' + c.slice(2) + L[c.slice(2)]);
    if (/^02..00$/.test(c) && this.car.stored.length) { const f = { '0C': h4(4*1850), '0D': h2(62), '05': h2(40 + 86), '04': h2(34*2.55) }[c.slice(2, 4)]; if (f) return this.frame('7E8', '42' + c.slice(2, 4) + '00' + f); }
    return 'NO DATA';
  }
}
const api = { SimCar, CARS }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
