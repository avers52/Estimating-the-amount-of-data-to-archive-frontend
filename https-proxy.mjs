import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.HTTPS_PORT || 8443);
const DIST_DIR = path.join(__dirname, 'dist');
const CERT_DIR = path.join(__dirname, 'certs');

const BACKEND_TARGET = process.env.BACKEND_URL || 'http://127.0.0.1:3000';
const S3_TARGET = process.env.S3_URL || 'http://127.0.0.1:9000';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function proxyRequest(req, res, targetBaseUrl) {
  const targetUrl = new URL(targetBaseUrl);
  const client = targetUrl.protocol === 'https:' ? https : http;

  const headers = {
    ...req.headers,
    host: targetUrl.host,
    'x-forwarded-host': req.headers.host || '',
    'x-forwarded-proto': 'https',
  };

  const proxyReq = client.request(
    {
      hostname: targetUrl.hostname,
      port: targetUrl.port || (targetUrl.protocol === 'https:' ? 443 : 80),
      path: req.url,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', (err) => {
    console.error('Ошибка проксирования:', err.message);
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ message: 'Сервис бэкенда или хранилища недоступен' }));
  });

  req.pipe(proxyReq);
}

function serveStaticFile(req, res) {
  const reqUrl = new URL(req.url || '/', `https://${req.headers.host || 'localhost'}`);
  let pathname = decodeURIComponent(reqUrl.pathname);

  if (pathname === '/') {
    pathname = '/index.html';
  }

  const candidatePath = path.normalize(path.join(DIST_DIR, pathname));
  if (!candidatePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let fileToServe = candidatePath;
  if (!fs.existsSync(fileToServe) || fs.statSync(fileToServe).isDirectory()) {
    fileToServe = path.join(DIST_DIR, 'index.html');
  }

  const stat = fs.statSync(fileToServe);
  const fileSize = stat.size;
  const ext = path.extname(fileToServe).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const range = req.headers.range;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
      res.end();
      return;
    }

    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Number(match[2]) : fileSize - 1;

    if (Number.isNaN(start) || Number.isNaN(end) || start > end || end >= fileSize) {
      res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
      res.end();
      return;
    }

    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });

    fs.createReadStream(fileToServe, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Length': fileSize,
    'Accept-Ranges': 'bytes',
    'Content-Type': contentType,
  });
  fs.createReadStream(fileToServe).pipe(res);
}

const keyPath = path.join(CERT_DIR, 'key.pem');
const certPath = path.join(CERT_DIR, 'cert.pem');

if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
  console.error('Не найдены сертификаты certs/key.pem и certs/cert.pem');
  console.error('Сначала выполните mkcert для localhost, 127.0.0.1 и локального IP ноутбука.');
  process.exit(1);
}

const httpsOptions = {
  key: fs.readFileSync(keyPath),
  cert: fs.readFileSync(certPath),
};

const server = https.createServer(httpsOptions, (req, res) => {
  const url = req.url || '/';

  if (url.startsWith('/api')) {
    return proxyRequest(req, res, BACKEND_TARGET);
  }

  if (url.startsWith('/s3')) {
    return proxyRequest(req, res, S3_TARGET);
  }

  return serveStaticFile(req, res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`HTTPS Reverse Proxy запущен на https://0.0.0.0:${PORT}`);
  console.log(`Статика фронтенда: ${DIST_DIR}`);
  console.log(`/api -> ${BACKEND_TARGET}`);
  console.log(`/s3  -> ${S3_TARGET}`);
});