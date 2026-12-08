// Fails the build if an inline <script> has no matching sha256 in site/_headers (the browser would block it).
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');

const headers = fs.readFileSync('site/_headers', 'utf8');
const used = new Set();
for (const file of fs.readdirSync('site', { recursive: true }).filter((f) => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join('site', file), 'utf8').replace(/\r\n/g, '\n');
  for (const [, body] of html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
    used.add(hash);
    if (!headers.includes(hash)) {
      console.error(`${file}: add ${hash} to script-src in site/_headers`);
      process.exitCode = 1;
    }
  }
}
for (const hash of headers.match(/'sha256-[^']+'/g) || []) {
  if (!used.has(hash)) {
    console.error(`site/_headers: ${hash} matches no inline script, remove it`);
    process.exitCode = 1;
  }
}
