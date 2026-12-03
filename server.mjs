import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 5200;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.wasm': 'application/wasm',
    '.task': 'application/octet-stream',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.flac': 'audio/flac'
};

const server = http.createServer((req, res) => {
    const reqUrl = decodeURIComponent((req.url || '/').split('?')[0]);
    const relPath = reqUrl === '/' ? '/index.html' : reqUrl;
    const safePath = path.normalize(path.join(__dirname, relPath));

    if (!safePath.startsWith(__dirname)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }

    fs.stat(safePath, (err, stats) => {
        if (err || !stats.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not Found');
            return;
        }

        const ext = path.extname(safePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        const range = req.headers.range;

        if (range) {
            const parts = range.replace(/bytes=/, '').split('-');
            const start = parseInt(parts[0], 10) || 0;
            const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
            const chunkSize = (end - start) + 1;
            res.writeHead(206, {
                'Content-Range': `bytes ${start}-${end}/${stats.size}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': chunkSize,
                'Content-Type': contentType,
                'Cache-Control': 'no-cache'
            });
            fs.createReadStream(safePath, { start, end }).pipe(res);
            return;
        }

        res.writeHead(200, {
            'Accept-Ranges': 'bytes',
            'Content-Length': stats.size,
            'Content-Type': contentType,
            'Cache-Control': 'no-cache'
        });
        fs.createReadStream(safePath).pipe(res);
    });
});

server.listen(PORT, '127.0.0.1', () => {
    console.log(`\n🎄 浪漫粉色粒子圣诞树已启动`);
    console.log(`   公主专属：http://localhost:${PORT}/`);
    console.log(`   通用空白：http://localhost:${PORT}/blank.html\n`);
});
