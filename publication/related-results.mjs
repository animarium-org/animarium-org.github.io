import fs from "node:fs";
import path from "node:path";

// Editorial links belong to the web library, outside the manuscript statement.
export function installRelatedResult(root, stage, contract, note) {
  const registry = new Map(JSON.parse(fs.readFileSync(path.join(root, "publication/entry-tags.json"), "utf8")).Tags);
  const source = contract.Routes.find(r => r.Kind === "entry" && "/" + contract.WorkId + r.Path === registry.get(note.source));
  const target = registry.get(note.target);
  if (!source || typeof target !== "string" || !fs.existsSync(path.join(root, target, "index.html"))) {
    throw new Error("Missing related result for " + note.source);
  }
  const fragment = source.Fragments.find(f => f.Kind === "latex-label").Id;
  const pages = contract.Routes.filter(r => ["entry", "section"].includes(r.Kind) && r.Fragments.some(f => f.Id === fragment));
  if (pages.length !== 2) throw new Error("Expected a section and an entry for " + fragment);
  const escape = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const noteHtml = '<aside aria-label="Animarium cross-reference"><p>' + escape(note.text) +
    ' <a href="https://animarium.org/tag/' + note.target + '/">[' + escape(note.label) + ']</a>.</p></aside>';
  for (const page of pages) {
    const file = path.join(stage, page.Path, "index.html");
    const html = fs.readFileSync(file, "utf8");
    const id = html.indexOf(' id="' + fragment + '"');
    const start = html.lastIndexOf("<", id);
    const element = html.slice(start).match(/^<(section|div)\b/)?.[1];
    if (id < 0 || !element) throw new Error("Missing statement block in " + file);
    let depth = 0;
    let end = 0;
    for (const m of html.slice(start).matchAll(new RegExp("</?" + element + "\\b[^>]*>", "g"))) {
      depth += m[0].startsWith("</") ? -1 : 1;
      if (depth === 0) { end = start + m.index + m[0].length; break; }
    }
    if (!end) throw new Error("Unclosed statement block in " + file);
    fs.writeFileSync(file, html.slice(0, end) + noteHtml + html.slice(end));
  }
}

// Insert the editorial note after the statement and any immediately following
// proof. A template keeps both the text and its links out of the default reader.
function blockEnd(html, start) {
  const pattern = /<\/?div\b[^>]*>/g;
  pattern.lastIndex = start;
  let depth = 0, m;
  while ((m = pattern.exec(html))) {
    depth += m[0].startsWith("</") ? -1 : 1;
    if (!depth) return pattern.lastIndex;
  }
  throw Error("Unclosed statement or proof at " + start);
}

export function installOptionalProofs(root, stage, contract) {
  const file = path.join(root, 'publication/bimodules-links.json');
  if (!fs.existsSync(file)) return;
  const {Source, WorkId, Chapter, Proofs} = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (contract.WorkId !== Source) return;
  const registry = new Map(JSON.parse(fs.readFileSync(path.join(root, "publication/entry-tags.json"), "utf8")).Tags);
  const targetPages = JSON.parse(fs.readFileSync(path.join(root, 'publication/locks', WorkId + '.json'), 'utf8')).Routes;
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  for (const source of new Set(Proofs.map(p => p.source))) {
    const entry = contract.Routes.find(r => r.Kind === 'entry' && '/' + Source + r.Path === registry.get(source));
    const label = entry?.Fragments.find(f => f.Kind === 'latex-label')?.Id;
    const pages = contract.Routes.filter(r => ['entry','section'].includes(r.Kind) && r.Fragments.some(f => f.Id === label));
    if (!label || pages.length !== 2) throw Error('Missing book result ' + source);
    const notes = Proofs.filter(p => p.source === source);
    const rows = notes.map(({href,locator,note}) => {
      const [route,fragment] = href.split('#');
      const dest = registry.get(route.match(/^\/tag\/([A-Z0-9]{4})\/$/)?.[1]) || route;
      const page = targetPages.find(r => r.Path === dest && r.Status === 'live');
      if (!page || (fragment && !page.Fragments.some(f => f.Id === fragment && f.Status === 'live'))) throw Error('Broken proof link ' + href);
      return '<p><a href="'+escape(href)+'">'+escape(locator)+'</a> · '+escape(note)+'</p>';
    }).join('');
    const content = '<template data-optional-proof="'+source+'"><div class="ai-proof-note" role="note"><strong>AI-generated · <a href="/'+WorkId+'/'+Chapter+'/#authorship">'+escape(notes[0].title)+'</a></strong>'+rows+'</div></template>';
    for (const page of pages) {
      const filename = path.join(stage, page.Path, 'index.html');
      let html = fs.readFileSync(filename,'utf8');
      const id = html.indexOf("id='"+label+"'");
      const start = html.lastIndexOf("<div class='newtheorem'>",id);
      if (id < 0 || start < 0) throw Error('Missing statement ' + label);
      let end = blockEnd(html,start);
      if (end < id) throw Error('Misplaced statement ' + label);
      if (/^\s*<div class=['"]proof['"]>/.test(html.slice(end))) end = blockEnd(html,end);
      html = html.slice(0,end) + content + html.slice(end);
      if (!html.includes('/publication/ai-reader-v1/related.js')) html = html.replace('</body>','<script src="/publication/ai-reader-v1/related.js"></script></body>');
      html = html.replace('</head>','<link rel="stylesheet" href="/publication/ai-reader-v1/related.css"></head>');
      fs.writeFileSync(filename,html);
    }
  }
}
