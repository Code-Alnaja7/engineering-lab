/* a pretend Bluetooth or USB reader inside the page, for trying sayyarti-laptop.html without one. It speaks like a real ELM327, answers in small pieces, and only understands one speed (window.SPEED) */
(() => {
  const sleep = ms => new Promise(r => setTimeout(r, ms)); window.LOG = []; window.ASKED = 0;
  const bare = l => { const m = /^7E[89](0[1-7])(.*)$/.exec(l); return m ? m[2].slice(0, 2*parseInt(m[1], 16)).replace(/../g, '$& ') : l; };       // the same answer from a reader that was not told to show headers. window.OFF = true: the car is switched off; RESET(): the starter motor resets the reader; GONE = true: it cannot be opened any more
  class Port {
    async open({ baudRate }) {
      if (this.readable) throw new DOMException('already open', 'InvalidStateError'); if (window.GONE) throw new DOMException('gone', 'NetworkError'); window.OPENS = (window.OPENS || []).concat(baudRate); const car = new SIM.SimCar(window.CAR || 'cap'), right = baudRate === (window.SPEED || 38400); let line = '', echo = true, head = false, ctl, busy = null;
      this.readable = new ReadableStream({ start: c => { ctl = c; } }); const say = async t => { for (let i = 0; i < t.length; i += 6) { try { ctl.enqueue(new TextEncoder().encode(t.slice(i, i + 6))); } catch (e) { return; } await sleep(1); } }; this.pull = () => { try { ctl.close(); } catch (e) {} };
      window.RESET = () => { echo = true; head = false; say('\r\rELM327 v1.5\r\r>'); };
      this.writable = new WritableStream({ write: async b => {
        if (!right) return say('\u0000~?x'); for (const c of new TextDecoder().decode(b)) {
          if (busy) { clearTimeout(busy); busy = null; await say('STOPPED\r\r>'); continue; } if (c !== '\r') { if (c !== ' ') line += c; continue; } const cmd = line; line = ''; LOG.push(cmd); const e = echo ? cmd + '\r' : ''; if (cmd === 'ATZ') { echo = true; head = false; } if (cmd === 'ATE0') echo = false; if (cmd === 'ATH1') head = true;
          if (cmd === '01FF') { say(e); busy = setTimeout(() => { busy = null; say('NO DATA\r\r>'); }, 9000); continue; } { const a = window.OFF && cmd[0] === '0' ? (cmd === '0100' ? 'SEARCHING...\rUNABLE TO CONNECT' : 'NO DATA') : car.answer(cmd); say(e + (head ? a : a.split('\r').map(bare).join('\r')) + '\r\r>'); }
        } } });
    }
    async setSignals() {}
    async close() { if (this.readable.locked || this.writable.locked) throw new TypeError('still in use'); this.readable = this.writable = null; }
  }
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { requestPort: async () => { window.ASKED++; if (window.CANCEL) throw new DOMException('No port selected by the user.', 'NotFoundError'); return window.PORT = new Port(); } } });
})();
