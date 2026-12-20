import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderDiscovery, installDiscovery } from './discovery.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'animarium-discovery-'));
function write(name, text = '<title>Page</title>') {
  fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
  fs.writeFileSync(path.join(root, name), text);
}
try {
  for (const name of ['index.html', 'about.html', 'ai-use.html', '404.html', 'tag/0001/index.html', 'private/draft.html']) write(name);
  write('old.html', '<link rel="canonical" href="https://animarium.org/about.html">');
  write('hidden.html', '<meta name="robots" content="noindex">');
  write('moved.html', '<meta http-equiv="refresh" content="0;url=/about.html">');
  const routes = ['work', 'chapter', 'section', 'entry', 'summary'].map((Kind, i) => ({ Path: `/work/${i ? Kind + '/' : ''}`, Kind, Status: 'live', ...(i === 0 ? { LastModified: '2026-12-01' } : {}) }));
  routes.push({ Path: '/work/alias/', Kind: 'alias', Status: 'live' }, { Path: '/work/retired/', Kind: 'entry', Status: 'tombstone' }, { Path: '/work/redirect/', Kind: 'entry', Status: 'redirect' });
  const ledger = { WorkId: 'work', PublicBase: '/work/', Routes: routes };
  write('publication/locks/work.json', JSON.stringify(ledger));
  for (const route of routes) write(route.Path.slice(1) + 'index.html');
  const edition = '/archive/sct/2026-12-18/';
  const digest = createHash('sha256').update('frozen copy').digest('hex');
  write('archive/index.html');
  write(edition + 'index.html');
  write(edition + 'book.pdf', 'frozen copy');
  write('publication/archives.json', JSON.stringify({ [edition]: { File: 'book.pdf', SHA256: digest } }));
  const files = renderDiscovery(root);
  const urls = [...files['sitemap.xml'].matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(urls.sort(), ['/', '/about.html', '/ai-use.html', '/archive/', edition, ...routes.slice(0, 5).map(route => route.Path)].map(url => 'https://animarium.org' + url).sort());
  assert(files['sitemap.xml'].includes('<lastmod>2026-12-01</lastmod>'));
  assert.equal(files['robots.txt'], 'User-agent: *\nAllow: /\nSitemap: https://animarium.org/sitemap.xml\n');
  assert(!fs.existsSync(path.join(root, 'sitemap.xml')));
  const pending = { ledger: { ...ledger, Routes: routes.slice(0, 1) }, directory: path.join(root, 'candidate') };
  write('candidate/index.html');
  assert(!renderDiscovery(root, pending)['sitemap.xml'].includes('/work/entry/'));
  installDiscovery(root, files);
  installDiscovery(root, files);
  assert.equal(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'), files['sitemap.xml']);
  write(edition + 'book.pdf', 'new copy');
  assert.throws(() => renderDiscovery(root), /Archived PDF changed/);
  console.log('Sitemap, archive integrity and robots tests passed.');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
