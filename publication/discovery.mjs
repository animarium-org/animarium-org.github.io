import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const origin = 'https://animarium.org';
export const discoveryFiles = ['sitemap.xml', 'robots.txt'];
const xml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

// Use the address ledgers, not a recursive HTML glob: the latter also finds
// permanent-tag redirects, retired pages, aliases and private build artifacts.
export function renderDiscovery(root, pending = null) {
  const pages = new Map();
  function add(urlPath, file, lastmod) {
    if (!urlPath.startsWith('/') || urlPath.startsWith('//') || /[?#]/.test(urlPath) || urlPath.startsWith('/tag/') || urlPath.endsWith('.pdf')) return;
    const url = new URL(urlPath, origin);
    if (url.origin !== origin || url.pathname !== urlPath) throw new Error(`Invalid sitemap address: ${urlPath}`);
    const html = fs.readFileSync(file, 'utf8');
    if (/<meta\b(?=[^>]*\bname=["']robots["'])(?=[^>]*\bcontent=["'][^"']*noindex)[^>]*>/i.test(html)
      || /<meta\b[^>]*http-equiv=["']refresh["']/i.test(html)) return;
    const canonical = html.match(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)["']/i)?.[1];
    if (canonical && new URL(canonical, url).href !== url.href) return;
    const modified = lastmod ?? html.match(/<meta\b(?=[^>]*(?:property|name)=["'](?:article:modified_time|dateModified)["'])[^>]*content=["']([^"']+)["']/i)?.[1];
    // Filesystem mtimes and the build clock are not content-modification dates.
    pages.set(url.href, /^\d{4}-\d{2}-\d{2}(?:T[^\s]+)?$/.test(modified ?? '') && !Number.isNaN(Date.parse(modified)) ? modified : null);
  }
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.html') || entry.name === '404.html') continue;
    add(entry.name === 'index.html' ? '/' : `/${entry.name}`, path.join(root, entry.name));
  }
  // The archive has an independent lifetime from the current editions.
  const archive = path.join(root, 'publication', 'archives.json');
  if (fs.existsSync(archive)) {
    add('/archive/', path.join(root, 'archive', 'index.html'));
    for (const [route, { File, SHA256 }] of Object.entries(JSON.parse(fs.readFileSync(archive, 'utf8')))) {
      if (!/^\/archive\/[a-z0-9-]+\/\d{4}-\d{2}-\d{2}\/$/.test(route) || !/^[a-zA-Z0-9_-]+\.pdf$/.test(File)) {
        throw new Error('Invalid archive path ' + route);
      }
      const directory = path.join(root, route);
      const digest = createHash('sha256').update(fs.readFileSync(path.join(directory, File))).digest('hex');
      if (digest !== SHA256) throw new Error('Archived PDF changed at ' + route);
      add(route, path.join(directory, 'index.html'));
    }
  }
  const ledgers = new Map();
  const locks = path.join(root, 'publication', 'locks');
  if (fs.existsSync(locks)) {
    for (const name of fs.readdirSync(locks).filter(name => name.endsWith('.json'))) {
      const ledger = JSON.parse(fs.readFileSync(path.join(locks, name), 'utf8'));
      ledgers.set(ledger.WorkId, { ledger, directory: path.join(root, ledger.PublicBase) });
    }
  }
  if (pending) ledgers.set(pending.ledger.WorkId, pending);
  for (const { ledger, directory } of ledgers.values()) {
    for (const route of ledger.Routes) {
      if (route.Status !== 'live' || route.Kind === 'alias') continue;
      if (!route.Path.startsWith(ledger.PublicBase)) throw new Error(`Sitemap route outside work: ${route.Path}`);
      const relative = route.Path.slice(ledger.PublicBase.length);
      const file = path.resolve(directory, relative, 'index.html');
      if (!file.startsWith(`${path.resolve(directory)}${path.sep}`)) throw new Error(`Sitemap route escapes work: ${route.Path}`);
      add(route.Path, file, route.LastModified ?? route.Lastmod);
    }
  }
  const entries = [...pages].sort(([left], [right]) => left.localeCompare(right));
  return {
    'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(([url, modified]) => `  <url><loc>${xml(url)}</loc>${modified ? `<lastmod>${xml(modified)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`,
    'robots.txt': `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`,
  };
}

export function installDiscovery(root, files) {
  for (const name of discoveryFiles) {
    const staged = path.join(root, `${name}.__staging__`);
    try {
      fs.writeFileSync(staged, files[name], 'utf8');
      fs.renameSync(staged, path.join(root, name));
    } finally {
      fs.rmSync(staged, { force: true });
    }
  }
}
