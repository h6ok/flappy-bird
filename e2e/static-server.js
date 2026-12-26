import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
};

/**
 * Serve `directory` under `base` with no build step, the way GitHub Pages does.
 * @returns {Promise<{ url: string, close: () => void }>}
 */
export function serveStatic(directory, base) {
  const root = resolve(directory);
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const path = join(root, pathname.slice(base.length) || 'index.html');
    const found =
      pathname.startsWith(base) &&
      path.startsWith(root + sep) &&
      existsSync(path) &&
      statSync(path).isFile();
    if (!found) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
    createReadStream(path).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}${base}`,
        close: () => server.close(),
      });
    });
  });
}
