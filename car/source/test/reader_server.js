/* a pretend Wi-Fi reader on this computer: node test/reader_server.js [cap|used|shake|fine] [port]   It speaks like a real ELM327: echo until ATE0, no headers until ATH1, answers in small pieces, SEARCHING..., and a ">" at the end.
   Things that happen in a real car can be sent as one word to the next port up: reset (the starter motor resets the reader), off and on (the switch), drop (the connection breaks) */
const net = require('net'), { SimCar } = require('../app/src/main/assets/sim.js');
const bare = l => { const m = /^7E[89](0[1-7])(.*)$/.exec(l); return m ? m[2].slice(0, 2*parseInt(m[1], 16)).replace(/../g, '$& ') : l; };                // the same answer as a reader gives it that was not told to show headers
function start(kind = 'cap', port = 35000, log = [], host = '127.0.0.1') {
  const open = new Set(); let off = false;
  const server = net.createServer(s => {
    const car = new SimCar(kind), me = { s, echo: true, head: false }; let line = '', busy = null; open.add(me); s.on('close', () => open.delete(me)); s.setNoDelay(true); s.on('error', () => {});
    const say = async (t, slow = 6) => { for (let i = 0; i < t.length; i += 7) { s.write(t.slice(i, i + 7)); await new Promise(r => setTimeout(r, slow)); } };
    s.on('data', async d => {
      for (const c of d.toString('latin1')) {
        if (busy) { clearTimeout(busy); busy = null; await say('STOPPED\r\r>'); continue; }                             // any key stops a running command, as on the real chip
        if (c !== '\r') { if (c !== ' ') line += c; continue; }
        const cmd = line; line = ''; log.push(cmd); const e = me.echo ? cmd + '\r' : ''; if (cmd === 'ATZ') { me.echo = true; me.head = false; } if (cmd === 'ATE0') me.echo = false; if (cmd === 'ATH1') me.head = true;
        if (cmd === '01FF') { s.write(e); busy = setTimeout(() => { busy = null; s.write('NO DATA\r\r>'); }, 9000); continue; }        // a command that hangs, for the test
        const a = off && cmd[0] === '0' ? (cmd === '0100' ? 'SEARCHING...\rUNABLE TO CONNECT' : 'NO DATA') : car.answer(cmd); await say(e + (me.head ? a : a.split('\r').map(bare).join('\r')) + '\r\r>');
      }
    });
  });
  const happen = what => { log.push('*' + what); if (what === 'off' || what === 'on') off = what === 'off'; for (const me of open) if (what === 'reset') { me.echo = true; me.head = false; me.s.write('\r\rELM327 v1.5\r\r>'); } else if (what === 'drop') me.s.destroy(); };
  return new Promise(r => server.listen(port, host, () => r({ server, port: server.address().port, log, happen })));
}
module.exports = { start };
if (require.main === module) start(process.argv[2], +process.argv[3] || 35000, [], '0.0.0.0').then(x => {                                                      // started by hand it also answers a phone on the same Wi-Fi
  const mine = Object.values(require('os').networkInterfaces()).flat().filter(a => a.family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).map(a => a.address);
  console.log('pretend reader ready. In the app, under the address of the reader: ' + (mine.join(' or ') || 'the address of this computer') + '   port ' + x.port + '\nStop it with Ctrl+C');
  net.createServer(s => { s.on('error', () => {}); s.on('data', d => { const w = String(d).trim(); x.happen(w); console.log(new Date().toTimeString().slice(0, 8), w); s.end(); }); }).listen(x.port + 1, '127.0.0.1');
});
