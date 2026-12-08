#!/usr/bin/env node
// Development-only static media server for Playback Lab HTTP tests (QUEST-0003). Serves app/media read-only, with
// HTTP Range support (needed by video players for seeking). Not for production; the real media host is
// livingframe-server. Usage: node scripts/dev-media-server.mjs [port=8765] [bind=0.0.0.0]
import { createServer } from 'node:http';
import { statSync, createReadStream } from 'node:fs';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'media');
const port = +(process.argv[2] || 8765);
const bind = process.argv[3] || '0.0.0.0';
const types = { '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.png': 'image/png' };

createServer((req, res) => {
  const name = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
  const file = join(dir, name);
  let st;
  try { st = file.startsWith(dir) && statSync(file); } catch { st = null; }
  if (!st || !st.isFile() || !['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(404); res.end(); console.log(`${req.method} ${req.url} 404`); return;
  }
  const headers = { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*' };
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  let start = 0, end = st.size - 1, status = 200;
  if (m) {
    start = m[1] ? +m[1] : st.size - +m[2];
    end = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
    if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); res.end(); return; }
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
  }
  headers['Content-Length'] = end - start + 1;
  res.writeHead(status, headers);
  console.log(`${req.method} ${req.url} ${status} ${req.headers.range || ''}`);
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(file, { start, end }).pipe(res);
}).listen(port, bind, () => console.log(`serving ${dir} on ${bind}:${port}`));
