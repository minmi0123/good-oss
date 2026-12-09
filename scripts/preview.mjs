// dist/ 를 http://localhost:4321/ 로 띄우는 정적 서버 (의존성 없음, Ctrl+C 로 끝)
// 사용: node scripts/preview.mjs [--port {번호}]
import { createReadStream, existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { ROOT } from './lib/data.mjs';

const DIST = path.join(ROOT, 'dist');
const HOST = '127.0.0.1';
const pi = process.argv.indexOf('--port');
const PORT = pi !== -1 ? Number(process.argv[pi + 1]) : 4321;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

if (!existsSync(DIST)) {
  console.error('dist/ 없음 — 먼저 npm run build 또는 npm run build:sample');
  process.exit(1);
}

function send(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, '405');

  let rel;
  try {
    rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    return send(res, 400, '400');
  }
  let file = path.join(DIST, path.normalize(rel));
  // dist 밖으로 나가는 경로 차단
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return send(res, 403, '403');

  try {
    let st = await stat(file);
    if (st.isDirectory()) {
      file = path.join(file, 'index.html');
      st = await stat(file);
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-store',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  } catch {
    send(res, 404, '404');
  }
  console.log(`${req.method} ${rel} ${res.statusCode}`);
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `포트 ${PORT} 사용 중 — --port 로 바꿈` : e.message);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`dist/ → http://localhost:${PORT}/  (Ctrl+C 로 끝)`);
});

process.on('SIGINT', () => {
  server.close();
  process.exit(0);
});
