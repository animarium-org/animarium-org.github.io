// Lean companion adapter for reader-shell-v1: the Lean panel, inline Lean blocks and the display setting.
// Source rendering, symbol links and passage lookup follow lean-commentary/viewer.js.
(() => {
  "use strict";
  const body = document.body;
  const byId = id => document.getElementById(id);
  const root = body.dataset.leanRoot || "./";
  const store = window.NotesReader;
  const prefKey = `notes-reader:${store?.workId || "synthetic-category-theory"}:v1:lean-display`;
  const wrapKey = `notes-reader:${store?.workId || "synthetic-category-theory"}:v1:lean-wrap`;
  const widthKey = `notes-reader:${store?.workId || "synthetic-category-theory"}:v1:lean-width`;
  const readPref = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
  const writePref = (key, value) => { try { localStorage.setItem(key, value); } catch { /* page-local only */ } };
  const narrow = matchMedia("(max-width: 1000px)");
  const panel = byId("lean-panel");
  const source = byId("lean-source");
  const scroller = byId("lean-scroll");
  const pagePassages = [...document.querySelectorAll(".passage[data-passage]")];
  let index = null, files = {}, symbols = {}, passages = {}, proofFor = {};
  const rangesByFile = new Map();
  const sources = new Map(), symbolCache = new Map(), rowCache = new Map();
  let painted = null, generation = 0, userClosed = false;

  function element(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  async function fetchOk(url) {
    const result = await fetch(url, { cache: "no-cache" });
    if (!result.ok) throw new Error(`Could not open ${url} (HTTP ${result.status}).`);
    return result;
  }
  const fileName = path => path.split("/").pop();
  const sourceURL = path => root + "source/" + files[path] + ".txt";
  const isLocal = key => { const p = passages[key]; return !!(p?.anchor && document.getElementById(p.anchor)?.dataset.passage === key); };
  function passageURL(key, path, line) {
    const p = passages[key];
    let url;
    if (p.anchor) url = new URL(root + p.home, location.href);
    else url = new URL(root + "../lean-pilot/" + p.earlier.split("#")[0], location.href);
    if (path) url.searchParams.set("file", path);
    if (line) url.searchParams.set("line", line);
    url.hash = p.anchor || p.earlier.split("#")[1];
    return url;
  }
  function placeURL(path, line, anchor) {
    const url = new URL(location.href);
    url.search = "";
    if (path) url.searchParams.set("file", path);
    if (line) url.searchParams.set("line", line);
    url.hash = anchor || "";
    return url;
  }

  // ---- Display mode ---------------------------------------------------------
  const choices = [...document.querySelectorAll("[data-lean-display-choice]")];
  const mode = () => (narrow.matches ? "inline" : readPref(prefKey, "side") === "inline" ? "inline" : "side");
  function setPanel(state) {
    body.dataset.leanPanel = state;
    panel.hidden = state === "closed";
  }
  function applyMode(initial = false) {
    const current = mode();
    body.dataset.leanDisplay = current;
    const preferred = readPref(prefKey, "side") === "inline" ? "inline" : "side";
    choices.forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.leanDisplayChoice === preferred));
      button.disabled = narrow.matches && button.dataset.leanDisplayChoice === "side";
    });
    document.querySelectorAll("[data-lean-narrow-note]").forEach(note => { note.hidden = !narrow.matches; });
    if (current === "inline") {
      buildInline();
      if (body.dataset.leanPanel === "open") setPanel("closed");
    } else if (pagePassages.length && !userClosed) {
      setPanel("open");
      if (!initial && index) restore("mode");
    }
  }
  choices.forEach(button => button.addEventListener("click", () => {
    writePref(prefKey, button.dataset.leanDisplayChoice);
    userClosed = false;
    applyMode();
  }));
  narrow.addEventListener("change", () => applyMode());

  // ---- Lean source rendering (from viewer.js) ------------------------------
  function colorLine(code, text, syntax) {
    const tokens = /\/-|-\/|--|"(?:\\.|[^"\\])*"?|[\p{L}_][\p{L}\p{M}\p{N}_'.₀-₉]*|[^\p{L}_"/-]+|./gu;
    const keyword = /^(?:abbrev|apply|axiom|by|calc|class|def|deriving|do|else|end|exact|example|extends|from|fun|have|if|import|in|inductive|instance|intro|let|match|namespace|noncomputable|obtain|open|private|refine|return|section|show|structure|suffices|theorem|then|universe|variable|where|with)$/;
    const fragments = [];
    let plain = "", comment = "";
    function flush() {
      if (plain) fragments.push(plain);
      if (comment) fragments.push(element("span", comment, "comment"));
      plain = ""; comment = "";
    }
    let match;
    while ((match = tokens.exec(text))) {
      const token = match[0];
      if (syntax.depth || token === "/-") {
        if (!syntax.depth) flush();
        const start = match.index;
        const delimiters = /\/-|-\//g;
        delimiters.lastIndex = start;
        let boundary;
        while ((boundary = delimiters.exec(text))) {
          syntax.depth += boundary[0] === "/-" ? 1 : -1;
          if (!syntax.depth) break;
        }
        tokens.lastIndex = boundary ? delimiters.lastIndex : text.length;
        comment = text.slice(start, tokens.lastIndex);
        flush();
      } else if (token === "--") {
        flush(); fragments.push(element("span", text.slice(match.index), "comment")); break;
      } else if (keyword.test(token) || token.startsWith('"')) {
        flush(); fragments.push(element("span", token, token.startsWith('"') ? "string" : "keyword"));
      } else {
        plain += token;
      }
    }
    flush();
    code.replaceChildren(...fragments);
  }
  function linkNames(code, spans, targets) {
    if (!spans?.length) return;
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    const runs = [];
    let offset = 0;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      runs.push({ node, offset });
      offset += node.length;
    }
    let i = runs.length - 1;
    for (const [start, end, target] of spans.slice().reverse()) {
      while (i > 0 && runs[i].offset > start) i--;
      const { node, offset: base } = runs[i];
      if (end > base + node.length) continue;
      const [name, path, line] = targets[target];
      const label = node.splitText(start - base);
      label.splitText(end - start);
      const link = element("a", label.data, "definition-link");
      link.href = placeURL(path, line).href;
      link.dataset.name = name; link.dataset.path = path; link.dataset.line = line;
      link.title = "Go to the definition of " + name;
      label.replaceWith(link);
    }
  }
  const moduleFile = name => { const path = name.replaceAll(".", "/") + ".lean"; return Object.hasOwn(files, path) ? path : null; };
  async function sourceFor(path) {
    if (!sources.has(path)) sources.set(path, await (await fetchOk(sourceURL(path))).text());
    return sources.get(path);
  }
  async function symbolsFor(path) {
    const digest = symbols[path];
    if (!digest) return null;
    if (!symbolCache.has(digest)) symbolCache.set(digest, await (await fetchOk(root + "symbols/" + digest + ".json")).json());
    return symbolCache.get(digest);
  }
  async function rowsFor(path) {
    if (rowCache.has(path)) return rowCache.get(path);
    const [contents, references] = await Promise.all([sourceFor(path), symbolsFor(path)]);
    const lines = contents.split(/\r?\n/);
    if (lines.at(-1) === "") lines.pop();
    const annotated = new Set();
    for (const { first, last } of rangesByFile.get(path) || []) for (let i = first; i <= last; i++) annotated.add(i);
    const syntax = { depth: 0 };
    const rows = lines.map((text, i) => {
      const n = i + 1;
      const row = element("div", undefined, "source-line");
      row.dataset.line = n;
      row.dataset.path = path;
      if (annotated.has(n)) row.classList.add("annotated");
      const number = element("button", String(n), "line-number");
      number.type = "button";
      number.tabIndex = -1;
      number.setAttribute("aria-label", `Line ${n}${annotated.has(n) ? ", with commentary" : ""}`);
      const code = element("code", text);
      code.style.setProperty("--indent", `${text.match(/^[ \t]*/)[0].replace(/\t/g, "  ").length}ch`);
      const imp = text.match(/^(\s*(?:(?:public|private|meta)\s+)*import\s+)([\w.]+)(.*)$/);
      if (!syntax.depth && imp && moduleFile(imp[2])) {
        const link = element("a", imp[2], "module-link");
        link.href = placeURL(moduleFile(imp[2])).href;
        link.dataset.path = moduleFile(imp[2]);
        code.replaceChildren(imp[1], link, imp[3]);
      } else {
        colorLine(code, text, syntax);
        if (references) linkNames(code, references.lines[n], references.targets);
      }
      row.append(number, code);
      return row;
    });
    markComments(lines,rows);
    const result = { rows, linked: !!references };
    rowCache.set(path, result);
    return result;
  }
  function covering(path, line) {
    const matches = (rangesByFile.get(path) || []).filter(r => r.first <= line && line <= r.last);
    matches.sort((a, b) => highlighted(b,line)-highlighted(a,line) || Number(isLocal(b.key)) - Number(isLocal(a.key)) || Number(!!passages[b.key].anchor) - Number(!!passages[a.key].anchor) || (a.last - a.first) - (b.last - b.first));
    const seen = new Set();
    return matches.filter(r => !seen.has(r.key) && seen.add(r.key));
  }

  // ---- Panel ------------------------------------------------------------------
  async function paint(path, focus) {
    const { rows, linked } = await rowsFor(path);
    if (painted !== path) {
      displayLines(source,rows);
      painted = path;
      const dir = path.slice(0, -fileName(path).length);
      byId("lean-path").replaceChildren(element("span", dir), element("strong", fileName(path)));
      const raw = byId("lean-raw");
      raw.href = sourceURL(path);
      raw.hidden = false;
      byId("lean-hint").textContent = linked ? "Click a line to read its passage; click an underlined name for its definition."
        : "Definition links are unavailable for this file at this revision.";
      scroller.scrollLeft = 0;
    }
    for (const node of source.querySelectorAll(".highlight, .current")) node.classList.remove("highlight", "current");
    for (const [file, first, last] of focus.refs || []) {
      if (file === path) for (let i = first; i <= last; i++) rows[i - 1]?.classList.add("highlight");
    }
    if (focus.line) rows[focus.line - 1]?.classList.add("current");
    showFocus(rows,focus,path);
    return rows;
  }
  function scrollCode(rows, line) {
    const row = visibleTarget(rows,rows.focusLine || line || 1);
    if (!row) return;
    const delta = row.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTop += delta - scroller.clientHeight * 0.2;
  }
  function choose(caption, items, current, action) {
    const box = byId("lean-choices");
    box.replaceChildren();
    box.hidden = items.length < 2;
    if (box.hidden) return;
    const label = element("label", caption);
    const select = element("select");
    for (const item of items) select.add(new Option(item));
    select.selectedIndex = Math.max(0, current);
    select.addEventListener("change", () => action(select.selectedIndex));
    label.append(select);
    box.append(label);
  }
  function note(content) {
    const box = byId("lean-note");
    box.replaceChildren(...(content || []));
    box.hidden = !content;
  }
  function earlierLink(key, path, line) {
    const p = passages[key];
    const link = element("a", `${p.title} · ${p.step}`);
    link.href = passageURL(key, path, line).href;
    return link;
  }
  function openPanel() {
    if (mode() === "side") setPanel("open"); else setPanel("overlay");
  }
  function updateBack() {
    const back = byId("lean-back");
    back.hidden = !(history.state?.leanDepth > 0);
  }

  // ---- Restore the state from the URL -----------------------------------------
  function activate(key, scrollProse) {
    document.querySelector(".passage.active")?.classList.remove("active");
    const p = passages[key];
    const node = p?.anchor ? document.getElementById(p.anchor) : null;
    if (!node) return null;
    node.classList.add("active");
    const proof = node.closest("details");
    if (proof && !proof.open && (scrollProse || body.dataset.proofMode !== "collapsed")) proof.open = true;
    if (scrollProse) node.scrollIntoView({ block: "start", behavior: "auto" });
    return node;
  }
  function keyFromHash(hash) {
    const node = hash && document.getElementById(hash);
    if (!node) return null;
    if (node.dataset.passage) return node.dataset.passage;
    const inner = node.querySelector?.(".passage[data-passage]");
    return inner?.dataset.passage || null;
  }
  async function restore(origin) {
    if (!index && !(new URL(location.href).searchParams.has("file") && await ensureIndex())) return;
    const turn = ++generation;
    const url = new URL(location.href);
    const hash = decodeURIComponent(url.hash.slice(1));
    let path = url.searchParams.get("file");
    if (path && index.moved[path]) path = index.moved[path];
    const requested = url.searchParams.get("line");
    let line = requested ? Number(requested) : null;
    let key = keyFromHash(hash);
    const hashIsPassage = !!(hash && document.getElementById(hash)?.dataset.passage);
    note(null);
    if (!key && !path) {
      if (mode() === "side" && pagePassages.length && !userClosed && origin !== "history") {
        key = pagePassages[0].dataset.passage;
        activate(key, false);
        const p = passages[key];
        [path, line] = [p.refs[0][0], p.refs[0][1]];
        openPanel();
        const rows = await paint(path, { refs: p.refs, line: null });
        if (turn !== generation) return;
        scroller.scrollTop = 0;
        scrollCode(rows, line);
        document.querySelector(".passage.active")?.classList.remove("active");
        if(selections[key])locations(p,path,null,key);else choose("Lean locations", [], 0, () => {});
        updateBack();
        return;
      }
      if (body.dataset.leanPanel !== "closed" && painted) return;
      return;
    }
    if (key) {
      const p = passages[key];
      let ref = p.refs.find(r => r[0] === path && (!line || (r[1] <= line && line <= r[2]))) || p.refs.find(r => r[0] === path) || p.refs[0];
      if (!path || !p.refs.some(r => r[0] === path)) { path = ref[0]; line = line && path === url.searchParams.get("file") ? line : ref[1]; }
      activate(key, origin === "load" || origin === "code" || origin === "history" ? hashIsPassage || origin === "code" : false);
      if (origin === "load" && !hashIsPassage) document.getElementById(hash)?.scrollIntoView({ block: "start" });
      if (mode() === "inline" && origin !== "code" && body.dataset.leanPanel === "closed") {
        openInline(key, ref);
        updateBack();
        return;
      }
      openPanel();
      const rows = await paint(path, { refs: p.refs, line: requested ? line : null });
      if (turn !== generation) return;
      scrollCode(rows, line || ref[1]);
      if(selections[key]) locations(p,path,requested?line:null,key);
      else {
      const refs = p.refs;
      choose("Lean locations", refs.map(([f, a, b, name]) => `${fileName(f)} · ${a === b ? a : a + "–" + b}`),
        refs.findIndex(([f, a, b]) => f === path && (!line || (a <= line && line <= b))),
        i => go(placeURL(refs[i][0], refs[i][1], p.anchor), "prose", false));
      const matches = requested ? covering(path, line).filter(m => isLocal(m.key)) : [];
      if (matches.length > 1) choose("Passages on this line", matches.map(m => `${passages[m.key].title} · ${passages[m.key].step}`),
        matches.findIndex(m => m.key === key), i => go(placeURL(path, line, passages[matches[i].key].anchor), "code", false));
      }
      byId("lean-status").textContent = `${path}, line ${rows.focusLine || line || ref[1]}. ${p.step}`;
    } else {
      // A file and line without a passage on this page.
      if (!Object.hasOwn(files, path)) { note([element("span", `This edition contains no file named ${path}.`)]); openPanel(); return; }
      document.querySelector(".passage.active")?.classList.remove("active");
      openPanel();
      const rows = await paint(path, { refs: [], line });
      if (turn !== generation) return;
      scrollCode(rows, line);
      choose("Lean locations", [], 0, () => {});
      const matches = line ? covering(path, line) : [];
      if (line && matches.length) {
        const items = [element("span", `Line ${line} is explained in `)];
        matches.slice(0, 3).forEach((m, i) => {
          if (i) items.push(element("span", i === matches.length - 1 || i === 2 ? " and " : ", "));
          const p = passages[m.key];
          items.push(element("span", p.anchor ? `${p.sub}: ` : `${p.sub} (earlier reader, outside this companion): `));
          items.push(earlierLink(m.key, path, line));
        });
        items.push(element("span", "."));
        note(items);
      } else if (line) {
        note([element("span", `No commentary passage covers line ${line}.`)]);
      }
      byId("lean-status").textContent = `${path}${line ? `, line ${line}` : ""}.`;
    }
    updateBack();
  }
  function go(url, origin, push = true) {
    if (url.href !== location.href) {
      if (push) history.pushState({ leanDepth: (history.state?.leanDepth || 0) + 1 }, "", url);
      else history.replaceState(history.state, "", url);
    }
    restore(origin);
  }
  function showPassage(key, origin = "prose") {
    const p = passages[key];
    if (!p) return;
    userClosed = false;
    go(placeURL(null, null, p.anchor), origin === "prose" ? "prose-keep" : origin, false);
  }
  function selectLine(path, line) {
    const match = covering(path, line)[0];
    if (match && isLocal(match.key)) return go(placeURL(path, line, passages[match.key].anchor), "code");
    if (match && passages[match.key].anchor) { location.href = passageURL(match.key, path, line).href; return; }
    go(placeURL(path, line), "code");
  }
  function definition(name, path, line) {
    const owner = proofFor[name];
    const target = owner && passages[owner]?.anchor ? owner : covering(path, line).find(m => passages[m.key].anchor)?.key;
    if (target && isLocal(target)) return go(placeURL(path, line, passages[target].anchor), "code");
    if (target) { location.href = passageURL(target, path, line).href; return; }
    go(placeURL(path, line), "code");
  }

  // ---- Inline Lean blocks ---------------------------------------------------------
  let inlineBuilt = false;
  function buildInline() {
    if (inlineBuilt || !index) return;
    inlineBuilt = true;
    for (const node of pagePassages) {
      const p = passages[node.dataset.passage];
      if (!p) continue;
      p.refs.forEach((ref, i) => {
        const [path, first, last] = ref;
        const details = element("details", undefined, "lean-inline");
        details.dataset.ref = i;
        const summary = element("summary");
        summary.append("Lean · ", element("code", fileName(path)), `, ${first === last ? "line " + first : `lines ${first}–${last}`}`);
        const excerpt = element("div", undefined, "lean-excerpt");
        const tools = element("div", undefined, "lean-inline-tools");
        const full = element("button", "Open the full file");
        full.type = "button";
        full.addEventListener("click", () => { userClosed = false; go(placeURL(path, ref[4]?.[0][0]||first, p.anchor), "code", false); });
        tools.append(commentsButton(),full);
        details.append(summary, excerpt, tools);
        details.addEventListener("toggle", async () => {
          if (!details.open || excerpt.childElementCount) return;
          try {
            const { rows } = await rowsFor(path);
            const spans = ref[4];
            const copies=rows.slice(first - 1,last).map(row => {
              const copy = row.cloneNode(true);
              copy.classList.remove("highlight","current","lean-context"); copy.hidden=false;
              return copy;
            });
            if(spans) inlineFocus(excerpt,copies,spans,tools); else displayLines(excerpt,copies);
          } catch (error) { excerpt.replaceChildren(element("p", error.message, "lean-load-error")); }
        });
        node.append(details);
      });
    }
  }
  function openInline(key, ref) {
    const node = document.getElementById(passages[key].anchor);
    const index_ = passages[key].refs.indexOf(ref);
    const details = node?.querySelector(`.lean-inline[data-ref="${Math.max(0, index_)}"]`);
    if (details) details.open = true;
  }

  // ---- File browser -------------------------------------------------------------
  function fileLink(path, text) {
    const link = element("a", text);
    link.href = placeURL(path).href;
    link.dataset.path = path;
    if (path === painted) link.setAttribute("aria-current", "true");
    return link;
  }
  function folderTree(paths, prefix) {
    const tree = new Map();
    for (const path of paths) {
      let node = tree;
      const parts = path.slice(prefix.length).split("/");
      for (const part of parts.slice(0, -1)) { if (!node.has(part)) node.set(part, new Map()); node = node.get(part); }
      node.set(parts.at(-1), path);
    }
    const render = node => {
      const list = element("ul");
      for (const [name, child] of node) {
        const li = element("li");
        if (typeof child === "string") li.append(fileLink(child, name));
        else {
          const folder = element("details");
          folder.append(element("summary", name));
          folder.addEventListener("toggle", () => { if (folder.open && folder.children.length === 1) folder.append(render(child)); });
          li.append(folder);
        }
        list.append(li);
      }
      return list;
    };
    return render(tree);
  }
  const filesIn = sub => [...sub.files, ...(sub.pages || []).flatMap(p => p.files)];
  function browser() {
    const list = byId("lean-file-list");
    const needle = byId("lean-filter").value.trim().toLowerCase().replace(/\.lean$/, "").replaceAll(".", "/");
    if (needle) {
      const ul = element("ul");
      for (const path of Object.keys(files)) if (path.toLowerCase().includes(needle)) { const li = element("li"); li.append(fileLink(path, path)); ul.append(li); }
      list.replaceChildren(ul.children.length ? ul : element("p", "No matching Lean files."));
      return;
    }
    const top = element("ul");
    const grouped = new Set();
    // index.tree: chapters → sections → subsections → files and page folders.
    for (const [position, chapterNode] of index.tree.entries()) {
      const chapter = element("details");
      const chapterFiles = chapterNode.sections.flatMap(s => s.subsections.flatMap(filesIn));
      chapter.open = index.tree.length === 1 || chapterFiles.includes(painted) || (!index.tree.some(c => c.sections.some(s => s.subsections.some(sub => filesIn(sub).includes(painted)))) && position === 0);
      const chapterSummary = element("summary", `Chapter ${chapterNode.number}: ${chapterNode.title}`);
      chapterSummary.title = chapterNode.folder;
      chapter.append(chapterSummary);
      const parts = element("ul");
      for (const section of chapterNode.sections) {
        const li = element("li");
        const details = element("details");
        details.open = section.subsections.some(s => filesIn(s).includes(painted));
        const summary = element("summary", section.title);
        summary.title = section.folder;
        if (!section.section) summary.append(element("span", "not yet in the companion", "tree-meta"));
        details.append(summary);
        const subs = element("ul");
        for (const sub of section.subsections) {
          filesIn(sub).forEach(f => grouped.add(f));
          const gli = element("li");
          const gd = element("details");
          gd.open = filesIn(sub).includes(painted);
          const gs = element("summary", sub.title);
          gs.title = sub.folder;
          gd.append(gs);
          const ul = element("ul");
          for (const f of sub.files) { const fli = element("li"); fli.append(fileLink(f, fileName(f))); ul.append(fli); }
          // Named page folders inside the subsection.
          for (const pg of sub.pages || []) {
            const pli = element("li");
            const pd = element("details");
            pd.open = pg.files.includes(painted);
            const ps = element("summary", pg.title);
            ps.title = pg.folder;
            pd.append(ps);
            const pul = element("ul");
            for (const f of pg.files) { const fli = element("li"); fli.append(fileLink(f, fileName(f))); pul.append(fli); }
            pd.append(pul);
            pli.append(pd);
            ul.append(pli);
          }
          gd.append(ul);
          gli.append(gd);
          subs.append(gli);
        }
        details.append(subs);
        li.append(details);
        parts.append(li);
      }
      chapter.append(parts);
      const chapterItem = element("li");
      chapterItem.append(chapter);
      top.append(chapterItem);
    }
    const others = element("details");
    others.append(element("summary", "Other Lean files"));
    const rest = Object.keys(files).filter(f => !grouped.has(f));
    others.addEventListener("toggle", () => { if (others.open && others.children.length === 1) others.append(folderTree(rest, "")); });
    const othersItem = element("li");
    othersItem.append(others);
    top.append(othersItem);
    list.replaceChildren(top);
  }
  function openBrowser() {
    byId("lean-filter").value = "";
    browser();
    byId("lean-browser").showModal();
    byId("lean-filter").focus();
  }

  // ---- Panel width and line wrapping ----------------------------------------------
  function setupResize() {
    const handle = byId("lean-resize");
    const apply = (px, save) => {
      const value = Math.round(Math.min(Math.max(px, 320), innerWidth * 0.7));
      document.documentElement.style.setProperty("--lean-width", value + "px");
      if (save) writePref(widthKey, value);
    };
    const stored = Number(readPref(widthKey, 0));
    if (stored) apply(stored, false);
    handle.addEventListener("pointerdown", e => { if (e.button) return; e.preventDefault(); handle.setPointerCapture(e.pointerId); body.classList.add("lean-resizing"); });
    handle.addEventListener("pointermove", e => { if (handle.hasPointerCapture(e.pointerId)) apply(innerWidth - e.clientX - 12, false); });
    const finish = e => { if (!handle.hasPointerCapture(e.pointerId)) return; handle.releasePointerCapture(e.pointerId); body.classList.remove("lean-resizing"); apply(innerWidth - e.clientX - 12, true); };
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);
    handle.addEventListener("dblclick", () => { document.documentElement.style.removeProperty("--lean-width"); try { localStorage.removeItem(widthKey); } catch {} });
    handle.addEventListener("keydown", e => {
      const current = panel.getBoundingClientRect().width;
      const step = e.shiftKey ? 80 : 24;
      const next = { ArrowLeft: current + step, ArrowRight: current - step }[e.key];
      if (next) { e.preventDefault(); apply(next, true); }
    });
  }
  // Keep the original row array indexed by source line. Only the displayed sequence
  // has fold controls. Excerpts get their own controls even when a block is clipped.
  const commentKey = "notes-reader:synthetic-category-theory:v1:lean-comments";
  let showComments = readPref(commentKey, "off") === "on";
  function markComments(lines, rows) {
    // Count nested Lean comments. Strings (including raw strings), quoted names
    // and character literals can contain apparent delimiters. Never fold mixed lines.
    let depth = 0, end = "", escaped = false;
    const mask = [];
    for (const text of lines) {
      let comment = depth > 0, code = !!end;
      for (let i = 0; i < text.length;) {
        if (depth) {
          if (text.startsWith("/-", i)) { depth++; i += 2; }
          else if (text.startsWith("-/", i)) { depth--; i += 2; }
          else i++;
        } else if (end) {
          if (escaped && text[i] === "\\") i += 2;
          else if (text.startsWith(end, i)) { i += end.length; end = ""; }
          else i++;
        } else if (text.startsWith("--", i)) {
          comment = true; break;
        } else if (text.startsWith("/-", i)) {
          comment = true; depth = 1; i += 2;
        } else if (/\s/.test(text[i])) i++;
        else {
          code = true;
          const raw = text[i] === "r" && text.slice(i).match(/^r(#*)"/);
          const char = text[i] === "'" && text.slice(i).match(/^'(?:\\.|[^'\\])'/u);
          if (char) { i += char[0].length; continue; }
          if (raw) { end = '"' + raw[1]; escaped = false; i += raw[0].length; continue; }
          if (text[i] === '"' || text[i] === "«") {
            escaped = text[i] === '"'; end = escaped ? '"' : "»";
          }
          i++;
        }
      }
      mask.push(comment && !code);
    }
    // Leave the entire file expanded if the scanner could not balance it.
    if (!depth && !end) mask.forEach((v, i) => { if (v) rows[i].dataset.commentOnly = ""; });
  }
  function commentsButton() {
    const button = element("button", "Comments", "lean-comments");
    button.type = "button";
    button.title = "Show all Lean source comments";
    button.setAttribute("aria-pressed", String(showComments));
    button.onclick = () => {
      writePref(commentKey, showComments ? "off" : "on");
      changeComments(!showComments, button);
    };
    return button;
  }
  function keepPosition(button, change) {
    const host = button?.closest(".lean-inline");
    const top = scroller.getBoundingClientRect().top;
    const anchor = [...source.querySelectorAll(".source-line:not([data-comment-only])")]
      .find(row => row.getBoundingClientRect().bottom > top);
    const y = anchor?.getBoundingClientRect().top;
    const inlineY = host && button.getBoundingClientRect().top;
    change();
    if (anchor) scroller.scrollTop += anchor.getBoundingClientRect().top - y;
    if (host) window.scrollBy(0, button.getBoundingClientRect().top - inlineY);
  }
  function changeComments(value, button) {
    keepPosition(button, () => {
      showComments = value;
      document.querySelectorAll(".lean-comments").forEach(b => b.setAttribute("aria-pressed", String(value)));
      document.querySelectorAll(".lean-fold:not(.lean-gap)").forEach(b => b.setFold(false));
    });
  }
  function displayLines(box, rows) {
    const content = document.createDocumentFragment();
    for (let i = 0; i < rows.length;) {
      const row = rows[i];
      if (!row.hasAttribute("data-comment-only")) { content.append(row); i++; continue; }
      const start = i;
      while (i < rows.length && rows[i].hasAttribute("data-comment-only")) i++;
      const group = rows.slice(start, i);
      const n = group.length, first = row.dataset.line;
      const label = (n === 1 ? first : first + "–" + group.at(-1).dataset.line) + "   " +
        (n === 1 ? "1 comment line" : n + " comment lines");
      const fold = element("button", label, "lean-fold");
      fold.type = "button";
      fold.setFold = expanded => {
        fold.hidden = showComments;
        fold.setAttribute("aria-expanded", String(expanded));
        for (const r of group) r.hidden = !showComments && !expanded;
      };
      fold.onclick = () => fold.setFold(fold.getAttribute("aria-expanded") !== "true");
      for (const r of group) r.commentFold = fold;
      fold.setFold(false);
      content.append(fold, ...group);
    }
    box.replaceChildren(content);
  }
  function visibleTarget(rows, line) {
    const row = rows[line - 1];
    if (!row?.hidden) return row;
    // Explicit line links reveal the requested source. Passage links prefer code.
    if (row.classList.contains("current")) { row.commentFold.setFold(true); return row; }
    for (let i = line; i < rows.length && rows[i].classList.contains("highlight"); i++) {
      if (!rows[i].hidden && rows[i].querySelector("code").textContent.trim()) return rows[i];
    }
    return row.commentFold;
  }
  function setupComments() {
    byId("lean-wrap").after(commentsButton());
    window.addEventListener("storage", event => {
      if (event.key === commentKey || !event.key) changeComments(readPref(commentKey,"off") === "on");
    });
    const room = () => {
      body.classList.toggle("lean-room", !panel.hidden && innerWidth - panel.getBoundingClientRect().width >= 1000);
    };
    new ResizeObserver(room).observe(panel);
    window.addEventListener("resize", room);
    room();
  }

const selections={};
function installFocus(compact){
  const paths=new Map(Object.entries(files).map(([path,id])=>[id,path]));
  for(const [key,[views,added]] of Object.entries(compact)){
    const p=passages[key];
    p.coverage=p.refs.concat(added.map(([id,a,b])=>[paths.get(id),a,b]));
    p.refs=views.map(([id,a,b,spans])=>[paths.get(id),a,b,null,spans]);
    selections[key]={views:p.refs};
  }
  const strip=element('div',undefined,'lean-focus-strip');
  scroller.before(strip);
  strip.hidden=true;
  // Some browser fonts lack the combining vector mark on the product sign.
  // Keep the original text for selection and copying, and draw the arrow in CSS.
  if(document.querySelector('.companion-article')){
    const token='×\u20d7';
    const walker=document.createTreeWalker(document.querySelector('.companion-article'),NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode()){
      const text=walker.currentNode;
      if(text.data.includes(token)&&!text.parentElement.closest('code,script,mjx-container'))nodes.push(text);
    }
    for(const text of nodes){
      const [first,...rest]=text.data.split(token);
      text.replaceWith(first,...rest.flatMap(part=>[element('span',token,'lean-directed-product'),part]));
    }
  }
}
function highlighted(match,line){
  const v=selections[match.key]?.views.find(r=>r[0]===match.path);
  return Number(v?v[4].some(([a,b])=>a<=line&&line<=b):true);
}
function showFocus(rows,focus,path){
  delete rows.focusLine;
  const strip=document.querySelector('.lean-focus-strip');
  strip.replaceChildren();
  strip.hidden=true;
  for(const row of source.querySelectorAll('.lean-context'))row.classList.remove('lean-context');
  const view=focus.refs?.find(r=>r[0]===path);
  const spans=view?.[4];
  if(!spans)return;
  for(const row of source.querySelectorAll('.highlight')){
    if(!spans.some(([a,b])=>a<=+row.dataset.line&&+row.dataset.line<=b))
      row.classList.replace('highlight','lean-context');
  }
  if(!focus.line)rows.focusLine=spans[0][0];
  const jump=n=>{delete rows.focusLine;scrollCode(rows,n)};
  const button=(text,n,title)=>{
    const b=element('button',text);
    b.type='button';b.title=title;b.setAttribute('aria-label',text+', '+title);
    b.onclick=()=>{
      const select=strip.querySelector('select');
      if(select)select.selectedIndex=0;
      jump(n);
    };
    strip.append(b);
  };
  const range=(a,b)=>a===b?String(a):a+'–'+b;
  strip.hidden=false;
  strip.append('Passage');
  if(spans.length>4){
    const select=element('select');
    select.setAttribute('aria-label','Code for this passage');
    const prompt=new Option('Jump to code','');
    prompt.disabled=true;
    select.add(prompt);
    for(const [a,b,name] of spans)select.add(new Option(range(a,b)+' · '+name,String(a)));
    const active=spans.findIndex(([a,b])=>a<=focus.line&&focus.line<=b);
    select.selectedIndex=Math.max(0,active)+1;
    select.onchange=()=>jump(Number(select.value));
    strip.append(select);
  }else{
    for(const [a,b,name] of spans)button(range(a,b),a,name);
  }
  button('Context',view[1],'Go to the start of the surrounding code');
}
function locations(p,path,line,key){
  const box=byId('lean-choices');
  box.replaceChildren();box.hidden=true;
  const picker=(caption,items,selected,action)=>{
    if(items.length<2)return;
    const label=element('label',caption), select=element('select');
    for(const item of items)select.add(new Option(item));
    select.selectedIndex=Math.max(0,selected);
    select.onchange=()=>action(select.selectedIndex);
    label.append(select);box.append(label);box.hidden=false;
  };
  picker('Lean file',p.refs.map(r=>fileName(r[0])),p.refs.findIndex(r=>r[0]===path),
    i=>go(placeURL(p.refs[i][0],null,p.anchor),'prose',false));
  if(!line)return;
  const hits=covering(path,line).filter(m=>passages[m.key].anchor);
  picker('Passages on this line',hits.map(m=>{
    const q=passages[m.key];
    return q.title+' · '+q.step+(highlighted(m,line)?'':' (context)');
  }),hits.findIndex(m=>m.key===key),i=>{
    const target=hits[i].key;
    if(isLocal(target))go(placeURL(path,line,passages[target].anchor),'code',false);
    else location.href=passageURL(target,path,line).href;
  });
}
function inlineFocus(excerpt,copies,spans,tools){
  const summary=tools.closest('details').querySelector('summary');
  const label=summary.lastChild,original=label.textContent;
  const intervals=spans.map(([a,b])=>a===b?String(a):a+'–'+b).join(', ');
  const button=element('button','Show context');
  button.type='button';
  let context=false;
  for(const row of copies){
    const n=+row.dataset.line;
    row.classList.add(spans.some(([a,b])=>a<=n&&n<=b)?'highlight':'lean-context');
  }
  const requested=new URL(location.href).searchParams;
  const line=Number(requested.get('line'));
  const anchor=tools.closest('.passage').id;
  if(location.hash==='#'+anchor&&requested.get('file')===copies[0].dataset.path){
    const target=copies.find(row=>Number(row.dataset.line)===line);
    if(target){target.classList.add('current');context=target.classList.contains('lean-context')}
  }
  if(!copies.some(row=>row.classList.contains('lean-context'))){
    displayLines(excerpt,copies);return;
  }
  const render=()=>{
    const shown=[];
    for(const row of copies){
      if(!context && row.classList.contains('lean-context'))continue;
      if(!context){
        const previous=Number(shown.at(-1)?.dataset.line??(+copies[0].dataset.line-1));
        const first=previous+1,last=+row.dataset.line-1;
        if(first<=last){
          const gap=element('button',(first===last?first:first+'–'+last)+'   Show context','lean-fold lean-gap');
          gap.type='button';
          gap.onclick=()=>{
            context=true;render();
            excerpt.scrollTop+=row.getBoundingClientRect().top-excerpt.getBoundingClientRect().top-excerpt.clientHeight/2;
            button.focus({preventScroll:true});
          };
          shown.push(gap);
        }
      }
      shown.push(row);
    }
    if(!context && shown.at(-1)!==copies.at(-1)){
      const a=Number(shown.at(-1).dataset.line)+1,b=Number(copies.at(-1).dataset.line);
      const gap=element('button',(a===b?a:a+'–'+b)+'   Show context','lean-fold lean-gap');
      gap.type='button';gap.onclick=()=>button.click();shown.push(gap);
    }
    displayLines(excerpt,shown);
    label.textContent=context?original:spans.length>5?', '+spans.length+' code ranges':', lines '+intervals;
    button.textContent=context?'Hide context':'Show context';
    button.setAttribute('aria-expanded',String(context));
  };
  button.onclick=()=>{context=!context;render()};
  tools.prepend(button);
  render();
  const active=excerpt.querySelector('.current');
  if(active){
    if(active.hidden)active.commentFold.setFold(true);
    excerpt.scrollTop+=active.getBoundingClientRect().top-excerpt.getBoundingClientRect().top-excerpt.clientHeight/3;
  }
}
  function setupWrap() {
    const button = byId("lean-wrap");
    let on = readPref(wrapKey, "on") !== "off";
    const apply = () => { body.classList.toggle("wrap-code", on); button.setAttribute("aria-pressed", String(on)); };
    button.addEventListener("click", () => { on = !on; writePref(wrapKey, on ? "on" : "off"); apply(); });
    apply();
  }

  // ---- Events ----------------------------------------------------------------------------
  const modified = e => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0;
  document.addEventListener("click", e => {
    if (modified(e)) return;
    const definitionLink = e.target.closest("a.definition-link");
    if (definitionLink) {
      e.preventDefault();
      userClosed = false;
      definition(definitionLink.dataset.name, definitionLink.dataset.path, Number(definitionLink.dataset.line));
      return;
    }
    const moduleLink = e.target.closest("a.module-link, #lean-file-list a[data-path]");
    if (moduleLink) {
      e.preventDefault();
      byId("lean-browser").close();
      userClosed = false;
      go(placeURL(moduleLink.dataset.path), "code");
      return;
    }
    const fileLinkInProse = e.target.closest("a[data-lean-file]");
    if (fileLinkInProse) {
      e.preventDefault();
      userClosed = false;
      go(placeURL(fileLinkInProse.dataset.leanFile, Number(fileLinkInProse.dataset.leanLine) || null), "code");
      return;
    }
    const row = e.target.closest(".source-line");
    if (row && !(window.getSelection()?.toString())) {
      selectLine(row.dataset.path, Number(row.dataset.line));
      return;
    }
    const locate = e.target.closest(".passage > .locate");
    const passage = e.target.closest(".passage[data-passage]");
    if (passage && (locate || (mode() === "side" && !e.target.closest("a, button, summary, .lean-inline") && !window.getSelection()?.toString()))) {
      if (mode() === "inline") { const first = passage.querySelector(".lean-inline"); if (first) first.open = true; return; }
      showPassage(passage.dataset.passage);
    }
  });
  byId("lean-back").addEventListener("click", () => history.back());
  byId("lean-files").addEventListener("click", openBrowser);
  byId("lean-browser-close").addEventListener("click", () => byId("lean-browser").close());
  byId("lean-filter").addEventListener("input", browser);
  byId("lean-close").addEventListener("click", () => { userClosed = true; setPanel("closed"); document.querySelector(".passage.active")?.classList.remove("active"); });
  byId("lean-open").addEventListener("click", async () => {
    if (!await ensureIndex()) return;
    if (body.dataset.leanPanel !== "closed") { userClosed = true; setPanel("closed"); return; }
    userClosed = false;
    if (painted) { openPanel(); return; }
    if (pagePassages.length) { showPassage(pagePassages[0].dataset.passage); return; }
    openPanel();
    openBrowser();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && body.dataset.leanPanel === "overlay" && !byId("lean-browser").open) setPanel("closed");
  });
  window.addEventListener("popstate", () => restore("history"));

  // About is human-written. Opening its file browser or following a ?file= link
  // is the first point at which the reader asks to see AI-generated code.
  let loading;
  async function ensureIndex() {
    if (!window.LeanConsent || !await window.LeanConsent.request()) return false;
    body.dataset.leanAccepted = "";
    loading ??= loadIndex();
    await loading;
    return true;
  }
  async function loadIndex() {
    index = await (await fetchOk(root + "companion-index.json")).json();
    ({ files, symbols, passages, proofFor } = index);
    installFocus((await import(new URL(root+"_assets/focus-plan.js",location.href).href)).default);
    for (const [key, p] of Object.entries(passages)) for (const [path, first, last] of p.coverage||p.refs) {
      if (!rangesByFile.has(path)) rangesByFile.set(path, []);
      rangesByFile.get(path).push({ key, first, last, path });
    }
  }
  async function init() {
    setupResize();
    setupWrap();
    setupComments();
    applyMode(true);
    if (body.classList.contains("companion-authored") && !new URL(location.href).searchParams.has("file")) return;
    if (await ensureIndex()) {
      applyMode(true);
      await restore("load");
    }
  }
  init().catch(error => {
    source.replaceChildren(element("p", error.message, "lean-load-error"));
  });
})();
