import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { renderNotice } from "./notice.mjs";
import { manageEntryTags } from "./entry-tags.mjs";
import { publishWork } from "./publish-notes.mjs";
import { installReaderShell } from "./reader-shell-v1/install.mjs";

assert.equal(renderNotice('Read [A & B](/work/entry/item/) or [Exercise 1](/work/section/topic/#ex:One).'),
  'Read <a href="/work/entry/item/">A &amp; B</a> or <a href="/work/section/topic/#ex:One">Exercise 1</a>.');
assert.equal(renderNotice('[<b>text</b>](/work/)'), '<a href="/work/">&lt;b&gt;text&lt;/b&gt;</a>');
for (const href of ["//example.org/", "https://example.org/", "javascript:alert(1)", "/../", "/bad/#id%22"]) {
  assert(!renderNotice("[text](" + href + ")").includes("<a "));
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), "notes-publisher-test-"));
const candidateRoot = path.join(root, "candidate");
const candidatePdf = path.join(candidateRoot, "book.pdf");
const configPath = path.join(root, "publication", "works", "test-notes.json");
const retirementsPath = path.join(root, "publication", "retirements", "test-notes.json");
const publicBase = "/notes/test-notes/";

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function testTagBlocks(order) {
  const site = path.join(root, order.join("-"));
  const file = path.join(site, "publication", "entry-tags.json");
  const config = id => path.join(site, "publication", "works", id + ".json");
  const readTags = () => JSON.parse(fs.readFileSync(file, "utf8")).Tags;
  const legacy = ["117G", "/efimov-k-theory/entry/old/"];
  writeJson(file, { SchemaVersion: 1, Tags: [legacy] });
  for (const [id, start] of [["efimov-k-theory", "2000"], ["gestalten", "3000"], ["companion", "A000"]]) {
    const work = { WorkId: id, EntryTags: true, EntryTagStart: start, AIGenerated: id === "companion",
      SourceBundle: id, PublicBase: "/" + id + "/" };
    const meta = path.join(site, id, "_meta");
    const names = id === "efimov-k-theory" ? ["old", "new"] : ["new"];
    writeJson(config(id), work);
    writeJson(path.join(meta, "public-contract.json"), {
      SchemaVersion: 1, WorkId: id, CanonicalBase: "https://example.test/" + id + "/",
      Routes: names.map(name => ({ Path: "/entry/" + name + "/", Kind: "entry" })),
    });
    writeJson(path.join(meta, "reading-navigation.json"), {
      entries: names.map(name => ({ page: "entry/" + name + "/index.html" })),
    });
  }
  const ai = JSON.parse(fs.readFileSync(config("companion"), "utf8"));
  for (const [change, error] of [
    [{ EntryTagStart: undefined }, /missing EntryTagStart/],
    [{ AIGenerated: false }, /A000 and above/],
    [{ EntryTagStart: "4000" }, /A000 and above/],
    [{ EntryTagStart: "2000", AIGenerated: false }, /multiple works/],
  ]) {
    writeJson(config("companion"), { ...ai, ...change });
    assert.throws(() => manageEntryTags(site, { allocate: order }), error);
    assert.deepEqual(readTags(), [legacy]);
  }
  writeJson(config("companion"), ai);
  for (const invalid of [["A001", { Alias: "117G" }], ["5000", "/companion/entry/new/"]]) {
    writeJson(file, { SchemaVersion: 1, Tags: [legacy, invalid] });
    assert.throws(() => manageEntryTags(site, { allocate: order }), /collection boundary/);
    assert.deepEqual(readTags(), [legacy, invalid]);
  }
  writeJson(file, { SchemaVersion: 1, Tags: [legacy] });
  for (const id of order) manageEntryTags(site, { allocate: [id] });
  assert.deepEqual(readTags(), [
    legacy, ["2000", "/efimov-k-theory/entry/new/"],
    ["3000", "/gestalten/entry/new/"], ["A000", "/companion/entry/new/"],
  ]);
  assert.equal(manageEntryTags(site, { allocate: order }).added, 0);
  // A full block stays full even when no work owns the next leading digit.
  const retired = [...readTags(), ["AZZZ", { Retired: "Withdrawn" }]];
  writeJson(file, { SchemaVersion: 1, Tags: retired });
  const meta = path.join(site, "companion", "_meta");
  const contractFile = path.join(meta, "public-contract.json");
  const contract = JSON.parse(fs.readFileSync(contractFile, "utf8"));
  contract.Routes.push({ Path: "/entry/extra/", Kind: "entry" });
  writeJson(contractFile, contract);
  writeJson(path.join(meta, "reading-navigation.json"), {
    entries: contract.Routes.map(r => ({ page: r.Path.slice(1) + "index.html" })),
  });
  assert.throws(() => manageEntryTags(site, { allocate: order }), /Tag range exhausted for companion/);
  assert.deepEqual(readTags(), retired);
}

function writePage(route, ids, links = []) {
  const filePath = path.join(candidateRoot, ...route.split("/").filter(Boolean), "index.html");
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `<!doctype html><html><head><meta charset="utf-8"></head><body><main><h1>Fixture</h1>${ids.map((id) => `<section id='${id}'>${id}</section>`).join("")}${links.map((link) => `<a href='${link}'>Linked page</a>`).join("")}</main></body></html>`, "utf8");
}

function writeCandidate({ includeRetiredRoute = true, includeOldFragment = true, pdfContents = "PDF version 1" }) {
  fs.rmSync(candidateRoot, { recursive: true, force: true });
  fs.mkdirSync(candidateRoot, { recursive: true });
  fs.writeFileSync(candidatePdf, pdfContents, "utf8");
  writePage("/", [], ["entry/current/", "book.pdf", "/sitemap.xml", "/robots.txt"]);
  const routes = [{ Path: "/", Kind: "work", LastModified: "2026-12-01", Fragments: [] }];
  if (includeRetiredRoute) {
    writePage("/entry/retired/", ["result:Retired"]);
    routes.push({
      Path: "/entry/retired/",
      Kind: "entry",
      SourceId: "retired",
      Fragments: [{ Id: "result:Retired", Kind: "latex-label" }],
    });
  }
  const fragmentIds = ["result:Current", ...(includeOldFragment ? ["detail-current--old-detail"] : [])];
  writePage("/entry/current/", fragmentIds, ["../../book.pdf", "../../book.pdf#nameddest=chapter.5", "../../book.pdf?download=1#page=7"]);
  routes.push({
    Path: "/entry/current/",
    Kind: "entry",
    SourceId: "current",
    Fragments: [
      { Id: "result:Current", Kind: "latex-label" },
      ...(includeOldFragment ? [{ Id: "detail-current--old-detail", Kind: "proof-detail" }] : []),
    ],
  });
  writeJson(path.join(candidateRoot, "_meta", "public-contract.json"), {
    SchemaVersion: 1,
    WorkId: "test-notes",
    CanonicalBase: "https://example.test/notes/test-notes/",
    Routes: routes,
  });
  writeJson(path.join(candidateRoot, "_meta", "reading-navigation.json"), {
    entries: routes.filter(({ Kind }) => Kind === "entry").map(({ Path }) => ({ page: `${Path.slice(1)}index.html` })),
  });
}

function writeRetirements({ retireRoute = false, aliasFragment = false }) {
  writeJson(retirementsPath, {
    SchemaVersion: 1,
    WorkId: "test-notes",
    Routes: retireRoute ? [{
      Path: "/notes/test-notes/entry/retired/",
      Action: "tombstone",
      Added: "2026-08-25",
      Reason: "This fixture route was intentionally retired.",
    }] : [],
    Fragments: aliasFragment ? [{
      Path: "/notes/test-notes/entry/current/",
      Fragment: "detail-current--old-detail",
      Action: "alias",
      Target: "/notes/test-notes/entry/current/#result:Current",
      Added: "2026-08-25",
      Reason: "This fixture fragment now uses the result anchor.",
    }] : [],
  });
}

try {
  writeJson(configPath, {
    SchemaVersion: 1,
    WorkId: "test-notes",
    SourceBundle: "candidate",
    SourcePdf: "candidate/book.pdf",
    EmbeddedPdf: "book.pdf",
    EntryTags: true,
    EntryTagStart: "0001",
    PublicDirectory: "notes/test-notes",
    PublicPdf: "notes/test-notes.pdf",
    PublicBase: publicBase,
    Lockfile: "publication/locks/test-notes.json",
    InitialAddressHistory: "historical-lock.json",
    Retirements: "publication/retirements/test-notes.json",
  });
  writeJson(path.join(root, "historical-lock.json"), {
    SchemaVersion: 1,
    WorkId: "test-notes",
    PublicBase: publicBase,
    Routes: [{
      Path: publicBase + "entry/current/",
      Kind: "entry",
      Status: "live",
      Fragments: [{ Id: "detail-current--old-detail", Kind: "proof-detail", Status: "live" }],
    }],
  });
  writeCandidate({ includeOldFragment: false });
  writeRetirements({});
  assert.throws(
    () => publishWork(configPath, { websiteRoot: root, checkOnly: true }),
    /Locked fragment .*#detail-current--old-detail disappeared/,
  );
  writeCandidate({});
  assert.deepEqual(manageEntryTags(root, { allocate: ["test-notes"] }), { total: 2, added: 2 });
  assert.deepEqual(manageEntryTags(root, { allocate: ["test-notes"] }), { total: 2, added: 0 });
  installReaderShell(candidateRoot, "_assets/reader");
  fs.appendFileSync(path.join(candidateRoot, "_assets/reader/reader.js"), "stale runtime");
  assert.throws(() => publishWork(configPath, { websiteRoot: root, checkOnly: true }), /Reader asset differs/);
  installReaderShell(candidateRoot, "_assets/reader");
  const currentTag = path.join(root, "tag", "0002", "index.html");
  assert.match(fs.readFileSync(currentTag, "utf8"), /<title>Tag 0002 · Animarium<\/title>/);
  fs.writeFileSync(currentTag, "stale redirect");
  assert.throws(() => publishWork(configPath, { websiteRoot: root, checkOnly: true }), /Missing or stale page for tag 0002/);
  manageEntryTags(root);
  publishWork(configPath, { websiteRoot: root, checkOnly: true });
  assert.ok(!fs.existsSync(path.join(root, 'sitemap.xml')), 'Preflight must not install a sitemap.');
  assert.ok(!fs.existsSync(path.join(root, 'robots.txt')), 'Preflight must not install robots.txt.');
  publishWork(configPath, { websiteRoot: root });
  assert.ok(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').includes('<urlset'));
  assert.ok(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').includes('<lastmod>2026-12-01</lastmod>'));
  assert.equal(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8'), 'User-agent: *\nAllow: /\nSitemap: https://animarium.org/sitemap.xml\n');
  fs.unlinkSync(path.join(root, "historical-lock.json"));
  assert.deepEqual(manageEntryTags(root, { check: true }), { total: 2, added: 0 });
  assert.match(fs.readFileSync(currentTag, "utf8"), /href="\/notes\/test-notes\/entry\/current\/"/);

  const publicRoot = path.join(root, "notes", "test-notes");
  const publicPdf = path.join(root, "notes", "test-notes.pdf");
  const previousRoot = `${publicRoot}.__previous__`;
  const previousPdf = `${publicPdf}.__previous__`;
  assert.equal(fs.readFileSync(publicPdf, "utf8"), "PDF version 1");
  assert.ok(!fs.existsSync(path.join(publicRoot, "book.pdf")));
  assert.match(fs.readFileSync(path.join(publicRoot, "index.html"), "utf8"), /href='\/notes\/test-notes\.pdf'/);
  assert.match(fs.readFileSync(path.join(publicRoot, "entry", "current", "index.html"), "utf8"), /href='\/notes\/test-notes\.pdf'/);
  const currentPage = fs.readFileSync(path.join(publicRoot, "entry", "current", "index.html"), "utf8");
  assert.match(currentPage, /href="https:\/\/example\.test\/tag\/0002\/"/);
  assert.match(currentPage, /href="https:\/\/example\.test\/notes\/test-notes\/entry\/current\/"/);
  assert.doesNotMatch(fs.readFileSync(path.join(publicRoot, "index.html"), "utf8"), /data-entry-links/);
  assert.match(currentPage, /href='\/notes\/test-notes\.pdf#nameddest=chapter\.5'/);
  assert.match(currentPage, /href='\/notes\/test-notes\.pdf\?download=1#page=7'/);
  fs.renameSync(publicRoot, previousRoot);
  publishWork(configPath, { websiteRoot: root, checkOnly: true });
  assert.ok(fs.existsSync(publicRoot));
  assert.ok(!fs.existsSync(previousRoot));

  fs.renameSync(publicPdf, previousPdf);
  publishWork(configPath, { websiteRoot: root, checkOnly: true });
  assert.ok(fs.existsSync(publicPdf));
  assert.ok(!fs.existsSync(previousPdf));

  writeCandidate({ pdfContents: "PDF version 2" });
  publishWork(configPath, { websiteRoot: root, checkOnly: true });
  assert.equal(fs.readFileSync(publicPdf, "utf8"), "PDF version 1");

  writeCandidate({ includeRetiredRoute: false });
  assert.throws(
    () => publishWork(configPath, { websiteRoot: root, checkOnly: true }),
    /Locked route .* disappeared without an explicit redirect or tombstone/,
  );

  writeRetirements({ retireRoute: true });
  assert.throws(() => publishWork(configPath, { websiteRoot: root, checkOnly: true }), /Tag 0001 points to missing entry/);
  const registryPath = path.join(root, "publication", "entry-tags.json");
  const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
  registry.Tags[0][1] = { Retired: "This result was withdrawn." };
  writeJson(registryPath, registry);
  manageEntryTags(root);
  publishWork(configPath, { websiteRoot: root });
  const retiredTag = fs.readFileSync(path.join(root, "tag", "0001", "index.html"), "utf8");
  assert.match(retiredTag, /This result was withdrawn\./);
  assert.doesNotMatch(retiredTag, /location\.replace/);
  registry.Tags[0][1] = { Alias: "0001" };
  writeJson(registryPath, registry);
  assert.throws(() => manageEntryTags(root), /Tag 0001 must alias an existing tag/);
  registry.Tags[0][1] = { Alias: "0002" };
  writeJson(registryPath, registry);
  manageEntryTags(root);
  assert.match(fs.readFileSync(path.join(root, "tag", "0001", "index.html"), "utf8"), /href="\/notes\/test-notes\/entry\/current\/"/);
  const tombstone = fs.readFileSync(path.join(root, "notes", "test-notes", "entry", "retired", "index.html"), "utf8");
  assert.match(tombstone, /Page retired/);
  assert.match(tombstone, /<title>Page retired · test-notes · Animarium<\/title>/);
  assert.match(tombstone, /id="result:Retired"/);

  writeCandidate({ includeRetiredRoute: false, includeOldFragment: false, pdfContents: "PDF version 2" });
  assert.throws(
    () => publishWork(configPath, { websiteRoot: root, checkOnly: true }),
    /Locked fragment .* disappeared without an explicit alias or tombstone/,
  );

  writeRetirements({ retireRoute: true, aliasFragment: true });
  publishWork(configPath, { websiteRoot: root });
  assert.equal(fs.readFileSync(publicPdf, "utf8"), "PDF version 2");
  const current = fs.readFileSync(path.join(root, "notes", "test-notes", "entry", "current", "index.html"), "utf8");
  assert.match(current, /id="detail-current--old-detail"/);
  assert.match(current, /#result:Current/);
  const ledger = JSON.parse(fs.readFileSync(path.join(root, "publication", "locks", "test-notes.json"), "utf8"));
  assert.equal(ledger.SourcePdfSha256, ledger.PublishedPdfSha256);
  assert.match(ledger.PublishedPdfSha256, /^[a-f0-9]{64}$/);
  assert.equal(ledger.Routes.find((route) => route.Path.endsWith("/entry/retired/")).Status, "tombstone");
  assert.equal(
    ledger.Routes.find((route) => route.Path.endsWith("/entry/current/"))
      .Fragments.find((fragment) => fragment.Id === "detail-current--old-detail").Status,
    "redirect",
  );

  writeJson(path.join(root, "publication", "works", "other-notes.json"), {
    WorkId: "other-notes",
    SourceBundle: "other-candidate",
    PublicBase: "/notes/other-notes/",
    EntryTags: true,
    EntryTagStart: "0004",
  });
  testTagBlocks(["companion", "efimov-k-theory", "gestalten"]);
  testTagBlocks(["gestalten", "efimov-k-theory", "companion"]);

  const otherMeta = path.join(root, "other-candidate", "_meta");
  writeJson(path.join(otherMeta, "public-contract.json"), {
    SchemaVersion: 1,
    WorkId: "other-notes",
    CanonicalBase: "https://example.test/notes/other-notes/",
    Routes: [{ Path: "/entry/first/", Kind: "entry", Fragments: [] }],
  });
  writeJson(path.join(otherMeta, "reading-navigation.json"), { entries: [{ page: "entry/first/index.html" }] });
  assert.deepEqual(manageEntryTags(root, { allocate: ["other-notes"] }), { total: 3, added: 1 });

  const contractPath = path.join(candidateRoot, "_meta", "public-contract.json");
  const contract = JSON.parse(fs.readFileSync(contractPath, "utf8"));
  writePage("/entry/added/", []);
  contract.Routes.push({ Path: "/entry/added/", Kind: "entry", Fragments: [] });
  writeJson(contractPath, contract);
  const readingNavigation = path.join(candidateRoot, "_meta", "reading-navigation.json");
  assert.throws(() => manageEntryTags(root, { allocate: ["test-notes"] }), /does not cover every entry/);
  writeJson(readingNavigation, { entries: [{ page: "entry/added/index.html" }, { page: "entry/current/index.html" }] });
  assert.throws(() => publishWork(configPath, { websiteRoot: root, checkOnly: true }), /No tag assigned to .*\/entry\/added\//);
  assert.deepEqual(manageEntryTags(root, { allocate: ["test-notes"] }), { total: 4, added: 1 });
  const expectedTags = [
    ...registry.Tags,
    ["0003", "/notes/test-notes/entry/added/"],
    ["0004", "/notes/other-notes/entry/first/"],
  ];
  assert.deepEqual(JSON.parse(fs.readFileSync(registryPath, "utf8")).Tags, expectedTags);
  const discoveryBefore = ['sitemap.xml', 'robots.txt'].map(name => fs.readFileSync(path.join(root, name), 'utf8'));
  publishWork(configPath, { websiteRoot: root, checkOnly: true });
  assert.deepEqual(['sitemap.xml', 'robots.txt'].map(name => fs.readFileSync(path.join(root, name), 'utf8')), discoveryBefore);

  writePage("/entry/overflow/", []);
  contract.Routes.push({ Path: "/entry/overflow/", Kind: "entry", Fragments: [] });
  writeJson(contractPath, contract);
  writeJson(readingNavigation, { entries: ["added", "current", "overflow"].map((id) => ({ page: `entry/${id}/index.html` })) });
  assert.throws(() => manageEntryTags(root, { allocate: ["test-notes"] }), /Tag range exhausted for test-notes/);
  assert.deepEqual(JSON.parse(fs.readFileSync(registryPath, "utf8")).Tags, expectedTags);
  // A new block permits future allocations without moving earlier citations.
  writeJson(configPath, { ...JSON.parse(fs.readFileSync(configPath, "utf8")), EntryTagStart: "1000" });
  assert.deepEqual(manageEntryTags(root, { allocate: ["test-notes"] }), { total: 5, added: 1 });
  assert.deepEqual(JSON.parse(fs.readFileSync(registryPath, "utf8")).Tags, [
    ...expectedTags,
    ["1000", "/notes/test-notes/entry/overflow/"],
  ]);

  // Moving the PDF to an external address removes the installed copy.
  const externalPdfUrl = "https://example.test/file/view?usp=link&x=1";
  const externalConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
  writeJson(configPath, { ...externalConfig, ExternalPdfUrl: externalPdfUrl });
  assert.throws(() => publishWork(configPath, { websiteRoot: root, checkOnly: true }), /either SourcePdf or ExternalPdfUrl/);
  delete externalConfig.SourcePdf;
  writeJson(configPath, { ...externalConfig, ExternalPdfUrl: "http://example.test/book.pdf" });
  assert.throws(() => publishWork(configPath, { websiteRoot: root, checkOnly: true }), /ExternalPdfUrl must be an https address/);
  writeJson(configPath, { ...externalConfig, ExternalPdfUrl: externalPdfUrl });
  fs.rmSync(candidatePdf);
  fs.writeFileSync(candidatePdf, "embedded placeholder", "utf8");
  publishWork(configPath, { websiteRoot: root });
  const redirectPath = path.join(publicPdf, "index.html");
  const redirect = fs.readFileSync(redirectPath, "utf8");
  assert.ok(redirect.includes('http-equiv="refresh" content="0; url=https://example.test/file/view?usp=link&amp;x=1"'));
  assert.ok(redirect.includes('<a href="https://example.test/file/view?usp=link&amp;x=1">'));
  assert.ok(!fs.existsSync(previousPdf));
  const externalPage = fs.readFileSync(path.join(root, "notes", "test-notes", "entry", "current", "index.html"), "utf8");
  assert.equal(externalPage.match(/href='https:\/\/example\.test\/file\/view\?usp=link&amp;x=1'/g).length, 3);
  assert.doesNotMatch(externalPage, /test-notes\.pdf/);
  const externalLedger = JSON.parse(fs.readFileSync(path.join(root, "publication", "locks", "test-notes.json"), "utf8"));
  assert.equal(externalLedger.ExternalPdfUrl, externalPdfUrl);
  assert.equal(externalLedger.SourcePdfSha256, undefined);
  assert.equal(externalLedger.PublishedPdfSha256, undefined);
  assert.match(externalLedger.PublishedPdfRedirectSha256, /^[a-f0-9]{64}$/);
  publishWork(configPath, { websiteRoot: root });
  fs.renameSync(publicPdf, previousPdf);
  fs.writeFileSync(publicPdf, "stray PDF", "utf8");
  publishWork(configPath, { websiteRoot: root, checkOnly: true });
  assert.equal(fs.readFileSync(redirectPath, "utf8"), redirect);
  assert.ok(!fs.existsSync(previousPdf));

  // The publication date replaces the build date on the work's pages and on
  // the collection home page entry for this work only.
  const currentPagePath = path.join(candidateRoot, "entry", "current", "index.html");
  fs.writeFileSync(currentPagePath, fs.readFileSync(currentPagePath, "utf8").replace("</body>", "<p>Updated <time data-edition-updated datetime=\"2000-01-01\">1 January 2000</time></p></body>"), "utf8");
  fs.writeFileSync(path.join(root, "index.html"), '<p><time data-edition-updated="test-notes">old</time> <time data-edition-updated="other-notes">other</time></p>\n', "utf8");
  publishWork(configPath, { websiteRoot: root, publishedOn: new Date(2026, 11, 12, 9, 0) });
  assert.match(fs.readFileSync(path.join(root, "notes", "test-notes", "entry", "current", "index.html"), "utf8"), /<time data-edition-updated datetime="2026-12-12">12 December 2026<\/time>/);
  assert.equal(fs.readFileSync(path.join(root, "index.html"), "utf8"), '<p><time data-edition-updated="test-notes" datetime="2026-12-12">12 December 2026</time> <time data-edition-updated="other-notes">other</time></p>\n');

  // Converting line endings, as core.autocrlf does on checkout, keeps the lock valid.
  const lockedPage = path.join(root, "notes", "test-notes", "entry", "current", "index.html");
  fs.writeFileSync(lockedPage, fs.readFileSync(lockedPage, "utf8").replaceAll("\n", "\r\n"), "utf8");
  publishWork(configPath, { websiteRoot: root, checkOnly: true });
  assert.match(fs.readFileSync(lockedPage, "utf8"), /\r\n/, "A matching CRLF checkout must not be rolled back.");
  console.log("Notes-publication regression tests passed.");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
import './test-discovery.mjs';
