// Shows site/ on this computer only: node serve.mjs, then open http://localhost:8080. (Python's server gives .mjs a type that browsers refuse.)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const site = new URL('./site/', import.meta.url);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const port = Number(process.env.PORT ?? 8080);
createServer(async (req, res) => {
  const asked = normalize(join('/', new URL(req.url, 'http://localhost').pathname)).replace(/\\/g, '/');
  const path = asked.endsWith('/') ? `${asked}index.html` : asked;
  try {
    const body = await readFile(new URL(`.${path}`, site));
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
