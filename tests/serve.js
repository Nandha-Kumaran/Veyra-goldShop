// Tiny static server for tests, so the suite needs no extra packages.
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', 'public');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const port = Number(process.env.PORT) || 4173;

http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  // Same rewrite as public/_redirects: category pages are served by index.html
  const page = url === '/' || /^\/jewellery(\/[a-z-]+)?\/?$/.test(url) ? 'index.html' : url;
  let file = path.join(root, page);
  if (!file.startsWith(root + path.sep) || false) file = '';
  fs.readFile(file, (err, body) => {
    if (err) {
      res.writeHead(404, { 'content-type': types['.html'] });
      return fs.createReadStream(path.join(root, '404.html')).pipe(res);
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
  });
}).listen(port, () => console.log(`Serving on http://localhost:${port}`));
