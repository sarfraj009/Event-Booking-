import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 4173);
const BACKEND_URL = (process.env.BACKEND_URL || 'https://eventora-backend-production-ad300455.up.railway.app').replace(/\/+$/, '');
const backendTarget = new URL(BACKEND_URL);

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.txt': 'text/plain; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
};

const shouldProxy = (urlPath) =>
    urlPath === '/api' ||
    urlPath.startsWith('/api/') ||
    urlPath === '/socket.io' ||
    urlPath.startsWith('/socket.io/');

const proxyToBackend = (req, res) => {
    const client = backendTarget.protocol === 'https:' ? https : http;
    const headers = { ...req.headers, host: backendTarget.host };
    delete headers['connection'];
    headers['x-forwarded-host'] = req.headers.host || '';
    headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || 'https';

    const proxyReq = client.request(
        {
            protocol: backendTarget.protocol,
            hostname: backendTarget.hostname,
            port: backendTarget.port || (backendTarget.protocol === 'https:' ? 443 : 80),
            method: req.method,
            path: req.url,
            headers,
        },
        (proxyRes) => {
            res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
            proxyRes.pipe(res);
        }
    );

    proxyReq.on('error', (err) => {
        console.error('Proxy error:', err.message);
        if (!res.headersSent) {
            res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        }
        res.end(JSON.stringify({ message: 'Backend service unavailable' }));
    });

    req.pipe(proxyReq);
};

const serveFile = (filePath, req, res, statusCode = 200) => {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isAsset = filePath.includes(`${path.sep}assets${path.sep}`);
    const isSw = path.basename(filePath) === 'sw.js';
    const stat = fs.statSync(filePath);

    res.writeHead(statusCode, {
        'Content-Type': contentType,
        'Content-Length': stat.size,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': isSw ? 'no-cache, no-store, must-revalidate' : (isAsset ? 'public, max-age=31536000, immutable' : 'no-cache'),
    });

    if (req.method === 'HEAD') {
        return res.end();
    }

    fs.createReadStream(filePath).pipe(res);
};

const server = http.createServer((req, res) => {
    const rawUrl = req.url || '/';
    const urlPath = rawUrl.split('?')[0];

    if (shouldProxy(urlPath)) {
        return proxyToBackend(req, res);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Method Not Allowed');
    }

    let decodedPath = '/';
    try {
        decodedPath = decodeURIComponent(urlPath);
    } catch {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Bad Request');
    }

    const safeRelative = path.normalize(decodedPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const candidate = path.join(distDir, safeRelative);

    if (candidate.startsWith(distDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return serveFile(candidate, req, res);
    }

    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(indexPath)) {
        return serveFile(indexPath, req, res);
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
});

// Proxy WebSocket upgrades (Socket.io) cleanly to backend
server.on('upgrade', (req, clientSocket, head) => {
    const rawUrl = req.url || '/';
    const urlPath = rawUrl.split('?')[0];
    if (!shouldProxy(urlPath)) {
        clientSocket.destroy();
        return;
    }

    const isHttps = backendTarget.protocol === 'https:';
    const port = Number(backendTarget.port || (isHttps ? 443 : 80));

    const connectUpstream = () => {
        if (isHttps) {
            return tls.connect({ host: backendTarget.hostname, port, servername: backendTarget.hostname });
        }
        return net.connect({ host: backendTarget.hostname, port });
    };

    const upstream = connectUpstream();

    upstream.on('connect', () => {
        const headerLines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
        for (const [key, val] of Object.entries(req.headers)) {
            if (key.toLowerCase() === 'host') {
                headerLines.push(`Host: ${backendTarget.host}`);
            } else if (Array.isArray(val)) {
                val.forEach((v) => headerLines.push(`${key}: ${v}`));
            } else if (val !== undefined) {
                headerLines.push(`${key}: ${val}`);
            }
        }
        headerLines.push('', '');
        upstream.write(headerLines.join('\r\n'));
        if (head && head.length) upstream.write(head);

        upstream.pipe(clientSocket);
        clientSocket.pipe(upstream);
    });

    upstream.on('error', () => clientSocket.destroy());
    clientSocket.on('error', () => upstream.destroy());
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Eventora frontend listening on port ${PORT} (proxying /api & /socket.io -> ${BACKEND_URL})`);
});
