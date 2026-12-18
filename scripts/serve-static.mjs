import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..', 'out');
const PORT = Number(process.env.PORT || 4173);
const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.m4a': 'audio/mp4',
  '.txt': 'text/plain; charset=utf-8',
};

async function resolveOutFile(relPathname) {
  let rel = relPathname;
  if (BASE_PATH && (rel === BASE_PATH || rel.startsWith(`${BASE_PATH}/`))) {
    rel = rel.slice(BASE_PATH.length) || '/';
  }

  const candidates = [];
  if (rel.endsWith('/')) {
    candidates.push(path.join(rel, 'index.html'));
  } else {
    candidates.push(rel);
    candidates.push(`${rel}.html`);
    candidates.push(path.join(rel, 'index.html'));
  }

  for (const cand of candidates) {
    const abs = path.resolve(OUT_DIR, `.${cand.startsWith('/') ? cand : `/${cand}`}`);
    if (abs !== OUT_DIR && !abs.startsWith(OUT_DIR + path.sep)) continue;
    const st = await fs.stat(abs).catch(() => null);
    if (st && st.isFile()) return abs;
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (BASE_PATH && pathname === '/') {
      res.writeHead(302, { Location: `${BASE_PATH}/` });
      res.end();
      return;
    }

    const filePath = await resolveOutFile(pathname);
    if (!filePath) {
      const notFoundPage = await resolveOutFile('/404.html');
      const body = notFoundPage ? await fs.readFile(notFoundPage) : Buffer.from('Not Found');
      res.writeHead(404, {
        'Content-Type': notFoundPage ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8',
      });
      res.end(body);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const data = await fs.readFile(filePath);

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': path.basename(filePath) === 'sw.js' ? 'no-cache, no-store, must-revalidate' : 'no-cache',
    });
    res.end(data);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`MetoDuko static export running at http://localhost:${PORT}${BASE_PATH || '/'}`);
});
