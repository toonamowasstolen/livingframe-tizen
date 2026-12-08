#!/usr/bin/env node
// Ordinary LAN control of the TV without the Tizen SDK (QUEST-0003), using the TV's local control interfaces
// that home-automation integrations use. These are widely used but unofficial Samsung interfaces (not in Samsung's
// TV web app documentation). Results on the test Frame (LS03T 2020, firmware T-NKMAKUC-2743.0), VERIFIED on TV:
//   launch  REST  POST   http://<tv>:8001/api/v2/applications/<appId>  -> launches, also from an HDMI input; no pairing
//   status  REST  GET    same URL -> {"running","visible","version"}
//   close   REST  DELETE same URL -> app closed
//   back    WSS :8002 remote-control channel, KEY_RETURN (needs one-time pairing) -> app handles BACK and exits
//   pair    WSS :8002 connect; the TV shows an Allow prompt once; the token is saved to .env.tizen (git-ignored, never printed)
// Not working on this firmware: WebSocket ms.channel.emit ed.apps.launch (DEEP_LINK and NATIVE_LAUNCH) and
// ed.installedApp.get return no reply and do nothing. Node's built-in WebSocket did not deliver the TV's messages.
//
// Usage: node scripts/tv-remote.mjs launch | status | close | back | pair | key KEY_<NAME>
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { connect as tlsConnect } from 'node:tls';
import { randomBytes } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(root, '.env.tizen');
const env = {};
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
}
const host = (process.env.TIZEN_TV_HOST || env.TIZEN_TV_HOST || '').replace(/:\d+$/, '');
if (!host) { console.error('error: set TIZEN_TV_HOST in .env.tizen'); process.exit(2); }
const config = readFileSync(join(root, 'app', 'config.xml'), 'utf8');
const appId = config.match(/<tizen:application\s[^>]*\bid="([^"]+)"/)[1];
const cmd = process.argv[2] || 'status';

// Minimal WebSocket client over TLS. Node's built-in WebSocket connected but never delivered this TV's
// messages (VERIFIED 2026-12-07), so frames are handled directly. The TV's LAN certificate is self-signed,
// so verification is disabled for this one socket only.
function openSocket(path) {
  const sock = tlsConnect({ host, port: 8002, rejectUnauthorized: false });
  const api = { onopen: null, onmessage: null, onclose: null, onerror: null };
  let buf = Buffer.alloc(0);
  let upgraded = false;
  sock.on('secureConnect', () => {
    sock.write(`GET ${path} HTTP/1.1\r\nHost: ${host}:8002\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
      `Sec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
  });
  sock.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    if (!upgraded) {
      const end = buf.indexOf('\r\n\r\n');
      if (end < 0) return;
      if (!/^HTTP\/1\.1 101/.test(buf.slice(0, end).toString())) { api.onerror && api.onerror({ message: 'upgrade refused' }); sock.end(); return; }
      upgraded = true;
      buf = buf.slice(end + 4);
      api.onopen && api.onopen();
    }
    while (buf.length >= 2) {
      const op = buf[0] & 0x0f;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (buf.length < off + len) return;
      const payload = buf.slice(off, off + len);
      buf = buf.slice(off + len);
      if (op === 1) api.onmessage && api.onmessage({ data: payload.toString('utf8') });
      else if (op === 8) { api.onclose && api.onclose({ code: len >= 2 ? payload.readUInt16BE(0) : 1005 }); sock.end(); }
    }
  });
  sock.on('error', (e) => api.onerror && api.onerror(e));
  api.send = (text) => {
    const data = Buffer.from(text, 'utf8');
    const mask = randomBytes(4);
    const head = data.length < 126 ? Buffer.from([0x81, 0x80 | data.length])
      : Buffer.concat([Buffer.from([0x81, 0x80 | 126]), Buffer.from([data.length >> 8, data.length & 0xff])]);
    const body = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i++) body[i] = data[i] ^ mask[i % 4];
    sock.write(Buffer.concat([head, mask, body]));
  };
  api.close = () => sock.destroy();
  return api;
}


const restUrl = `http://${host}:8001/api/v2/applications/${appId}`;

async function rest(method) {
  const t0 = Date.now();
  const res = await fetch(restUrl, { method, signal: AbortSignal.timeout(15000) });
  const body = await res.text();
  console.log(`${method} ${appId}: HTTP ${res.status} in ${Date.now() - t0} ms: ${body.trim()}`);
  if (!res.ok) process.exit(1);
}

function wsCommand(after) {
  const name = Buffer.from('LivingFrame Dev').toString('base64');
  let path = `/api/v2/channels/samsung.remote.control?name=${name}`;
  if (env.TIZEN_TV_TOKEN) path += `&token=${env.TIZEN_TV_TOKEN}`;
  const ws = openSocket(path);
  const t0 = Date.now();
  const done = (code, msg) => { if (msg) console.log(msg); try { ws.close(); } catch { /* ignore */ } setTimeout(() => process.exit(code), 100); };
  const timer = setTimeout(() => done(1, 'timeout: no response from the TV within 60 s'), 60000);
  ws.onerror = (e) => done(1, `connection error: ${e.message || e.type}`);
  ws.onopen = () => console.log('socket open; waiting for the TV (accept the prompt on screen if shown)');
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.event === 'ms.channel.connect') {
      clearTimeout(timer);
      if (d.data && d.data.token && d.data.token !== env.TIZEN_TV_TOKEN) {
        appendFileSync(envFile, `\nTIZEN_TV_TOKEN=${d.data.token}\n`);
        console.log('paired: token saved to .env.tizen');
      }
      console.log(`connected in ${Date.now() - t0} ms`);
      after(ws, done);
    } else if (d.event === 'ms.channel.timeOut') {
      clearTimeout(timer); done(1, 'timeOut: the TV waited for approval that was not given (prompt not accepted or not visible)');
    } else if (d.event === 'ms.channel.unauthorized') {
      clearTimeout(timer); done(1, 'unauthorized: the TV denied the connection (check Device Connection Manager)');
    }
  };
}

const key = (ws, k) => ws.send(JSON.stringify({ method: 'ms.remote.control', params: { Cmd: 'Click', DataOfCmd: k, Option: 'false', TypeOfRemote: 'SendRemoteKey' } }));

if (cmd === 'launch') await rest('POST');
else if (cmd === 'status') await rest('GET');
else if (cmd === 'close') await rest('DELETE');
else if (cmd === 'back') wsCommand((ws, done) => { key(ws, 'KEY_RETURN'); setTimeout(() => done(0, 'sent KEY_RETURN'), 1000); });
else if (cmd === 'key' && /^KEY_[A-Z0-9_]+$/.test(process.argv[3] || '')) wsCommand((ws, done) => { key(ws, process.argv[3]); setTimeout(() => done(0, `sent ${process.argv[3]}`), 1000); });
else if (cmd === 'pair') wsCommand((ws, done) => done(0, 'paired / authorized'));
else { console.error('usage: node scripts/tv-remote.mjs launch | status | close | back | pair | key KEY_<NAME>'); process.exit(2); }
