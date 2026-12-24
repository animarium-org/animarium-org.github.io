// Shared Settings panel. Let each book's own adapter manage its proof and navigation DOM.
(() => {
 'use strict';
 const prefix='animarium:reading:v1:';
 const consent='animarium:ai-mathematics:v1:consent';
 const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
 const save=(k,v)=>{try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);return true}catch{return false}};
 const get=(k,fallback)=>read(prefix+k)??fallback;
 const theme=()=>get('theme',read('animarium:ai-math:appearance')||'auto');
 const root=document.documentElement;
 const paint=value=>{
   if(value==='dark'||value==='light')root.dataset.theme=value;
   else delete root.dataset.theme;
 };
 paint(theme());
 const find=s=>document.querySelector(s);
 const icon=path=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
 const settingsIcon=icon('<path d="M4 5h16M4 12h16M4 19h16"/><circle cx="9" cy="5" r="2.3"/><circle cx="16" cy="12" r="2.3"/><circle cx="8" cy="19" r="2.3"/>');
 const pdfIcon=icon('<path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7M9 17h5"/>');
 const closeIcon=icon('<path d="M5 5l14 14m0-14L5 19"/>');
 const radio=(key,title,values)=>`<div class="rs-row"><span id="rs-${key}-label">${title}</span>
   <div class="rs-group" role="radiogroup" aria-labelledby="rs-${key}-label">${Object.entries(values).map(([v,t])=>`<label><input type="radio" name="rs-${key}" value="${v}"><span>${t}</span></label>`).join('')}</div></div>`;
 const toggle=(id,title)=>`<label class="rs-row rs-switch"><span>${title}</span><input id="rs-${id}" type="checkbox" role="switch"></label>`;
 function mount(){
   if(find('#reader-dock')||find('#ai-reading,#lean-reading')||document.body.hasAttribute('data-pdf'))return;
   const body=document.body, ai=body.classList.contains('ai-work');
   const home=find('#ai-collection'), old=find('.utility-dock'), pdf=find('.manuscript-trigger,.ai-work .tools a');
   const nav=old?.querySelector('[data-navigation-visibility]');
   const nativeProof=mode=>old?.querySelector('button[data-proof-mode="'+mode+'"]');
   const dock=document.createElement('div');
   dock.id='reader-dock';
   dock.setAttribute('role','group');
   dock.setAttribute('aria-label','Page tools');
   dock.innerHTML=`<button type="button" class="rs-action" id="reader-settings" aria-expanded="false" aria-controls="reader-options">${settingsIcon} Settings</button>
    <div id="reader-options" role="region" aria-labelledby="rs-label" hidden>
      <div class="rs-heading"><strong id="rs-label">Reader settings</strong><button type="button" aria-label="Close settings" id="rs-close">${closeIcon}</button></div>
      ${radio('theme','Theme',{auto:'System',light:'Light',dark:'Dark'})}
      ${radio('proof','Proofs',{displayed:'Expanded',collapsed:'Collapsed'})}
      ${toggle('navigation','Show navigation')}
      <div class="rs-special">${toggle('ai','Show AI-generated content')}
       <p id="rs-ai-scope">Articles and chapters. The Lean companion has its own setting.</p>
      </div>
      ${toggle('lean','Show Lean companion')}
      <div class="rs-status">Saved on this device for all Animarium texts.</div>
    </div>`;
   const panel=dock.querySelector('#reader-options');
   const trigger=dock.querySelector('#reader-settings');
   const local=s=>dock.querySelector(s);
   const lean=old?.querySelector('#lean-open');
   if(lean){
     // Preserve handlers on the original code viewer, mode choices, links and withdrawal.
     lean.className='rs-action';lean.textContent='λ Lean';
     dock.append(lean);
   }
   if(pdf){
     const link=document.createElement('a');
     link.className='rs-action';
     link.href=pdf.href;
     link.title=pdf.title||'View PDF';
     link.innerHTML=pdfIcon+' PDF';
     dock.append(link);
   }
   const extras=old?.querySelectorAll('.preset-group:has([data-lean-display-choice]),[data-lean-narrow-note]');
   if(extras?.length){
     const row=document.createElement('div');row.className='rs-special rs-lean';
     for(const el of extras){
       if(el.matches('.preset-group')){
         const group=document.createElement('div');
         group.className='rs-row';group.textContent='Lean code';
         el.className='rs-group';
         for(const btn of el.querySelectorAll('button')){
           btn.title=btn.textContent;
           btn.textContent=btn.dataset.leanDisplayChoice==='side'?'Side panel':'Inline';
         }
         group.append(el);row.append(group);
       }else{
         row.append(el);
       }
     }
     panel.insertBefore(row,local('.rs-status'));
   }
   // The existing Lean opt-in is the single source of truth for both editions.
   const showLean=local('#rs-lean'),collection=find('#formalizations');
   const book=location.pathname.startsWith('/synthetic-category-theory/');
   const destinations=book ? {"/synthetic-category-theory/":[["/lean/synthetic-category-theory/","Lean companion"]],"/synthetic-category-theory/chapter/the-language-of-synthetic-category-theory/":[["/lean/synthetic-category-theory/chapter/the-language-of-synthetic-category-theory/index.html","Chapter 1 in Lean"]],"/synthetic-category-theory/section/the-language-of-synthetic-category-theory/the-basic-vocabulary/":[["/lean/synthetic-category-theory/section/identifications-and-equivalences/index.html","Identifications and equivalences"]],"/synthetic-category-theory/section/the-language-of-synthetic-category-theory/coherences/":[["/lean/synthetic-category-theory/section/identifications-and-equivalences/index.html","Identifications and equivalences"]],"/synthetic-category-theory/section/the-language-of-synthetic-category-theory/equivalences-of-categories/":[["/lean/synthetic-category-theory/section/identifications-and-equivalences/index.html","Identifications and equivalences"],["/lean/synthetic-category-theory/section/products-and-mapping-animae/index.html","Products and mapping animae"]],"/synthetic-category-theory/section/the-language-of-synthetic-category-theory/categories-over-a-base/":[["/lean/synthetic-category-theory/section/identifications-and-equivalences/index.html","Identifications and equivalences"],["/lean/synthetic-category-theory/section/products-and-mapping-animae/index.html","Products and mapping animae"],["/lean/synthetic-category-theory/section/cones-and-pullbacks/index.html","Cones and pullbacks"],["/lean/synthetic-category-theory/section/further-calculus/index.html","Substitution, coproducts and further pullback calculus"],["/lean/synthetic-category-theory/section/categories-over-a-base/index.html","Categories over a base"],["/lean/synthetic-category-theory/section/dependent-products/index.html","Dependent products"]],"/synthetic-category-theory/section/the-language-of-synthetic-category-theory/mapping-animae/":[["/lean/synthetic-category-theory/section/products-and-mapping-animae/index.html","Products and mapping animae"],["/lean/synthetic-category-theory/section/cones-and-pullbacks/index.html","Cones and pullbacks"],["/lean/synthetic-category-theory/section/further-calculus/index.html","Substitution, coproducts and further pullback calculus"]],"/synthetic-category-theory/section/the-language-of-synthetic-category-theory/initial-categories-and-coproducts/":[["/lean/synthetic-category-theory/section/products-and-mapping-animae/index.html","Products and mapping animae"],["/lean/synthetic-category-theory/section/cones-and-pullbacks/index.html","Cones and pullbacks"],["/lean/synthetic-category-theory/section/further-calculus/index.html","Substitution, coproducts and further pullback calculus"]],"/synthetic-category-theory/section/the-language-of-synthetic-category-theory/functor-categories/":[["/lean/synthetic-category-theory/section/products-and-mapping-animae/index.html","Products and mapping animae"],["/lean/synthetic-category-theory/section/cones-and-pullbacks/index.html","Cones and pullbacks"],["/lean/synthetic-category-theory/section/functor-categories-and-pushouts/index.html","Functor categories and pushouts"]],"/synthetic-category-theory/section/the-language-of-synthetic-category-theory/pullbacks-of-categories/":[["/lean/synthetic-category-theory/section/cones-and-pullbacks/index.html","Cones and pullbacks"],["/lean/synthetic-category-theory/section/further-calculus/index.html","Substitution, coproducts and further pullback calculus"]],"/synthetic-category-theory/section/the-language-of-synthetic-category-theory/pushout-squares/":[["/lean/synthetic-category-theory/section/functor-categories-and-pushouts/index.html","Functor categories and pushouts"]],"/synthetic-category-theory/chapter/the-internal-structure-of-categories/":[["/lean/synthetic-category-theory/chapter/the-internal-structure-of-categories/index.html","Chapter 2 in Lean"]],"/synthetic-category-theory/section/the-internal-structure-of-categories/morphisms-and-diagrams/":[["/lean/synthetic-category-theory/section/morphisms-and-evaluation/index.html","Morphisms and evaluation at points"],["/lean/synthetic-category-theory/section/arrow-families/index.html","Families of arrows"],["/lean/synthetic-category-theory/section/hom-categories/index.html","Hom categories and the walking triangle"],["/lean/synthetic-category-theory/section/triangles-and-squares/index.html","Commutative triangles and squares"],["/lean/synthetic-category-theory/section/segal-axiom/index.html","The Segal axiom"],["/lean/synthetic-category-theory/section/slice-categories/index.html","Slice categories"],["/lean/synthetic-category-theory/section/cartesian-fibrations/index.html","Cartesian and cocartesian fibrations"]],"/synthetic-category-theory/section/the-internal-structure-of-categories/the-segal-axiom/":[["/lean/synthetic-category-theory/section/arrow-families/index.html","Families of arrows"],["/lean/synthetic-category-theory/section/segal-axiom/index.html","The Segal axiom"],["/lean/synthetic-category-theory/section/isomorphisms-and-rezk/index.html","Isomorphisms and the Rezk axiom"]],"/synthetic-category-theory/section/the-internal-structure-of-categories/the-rezk-axiom/":[["/lean/synthetic-category-theory/section/isomorphisms-and-rezk/index.html","Isomorphisms and the Rezk axiom"],["/lean/synthetic-category-theory/section/groupoids-and-animae/index.html","Groupoids and animae"]],"/synthetic-category-theory/section/the-internal-structure-of-categories/exercises/":[["/lean/synthetic-category-theory/section/isomorphisms-and-rezk/index.html","Isomorphisms and the Rezk axiom"]],"/synthetic-category-theory/section/the-internal-structure-of-categories/groupoids/":[["/lean/synthetic-category-theory/section/groupoids-and-animae/index.html","Groupoids and animae"]],"/synthetic-category-theory/section/the-internal-structure-of-categories/recognizing-animae/":[["/lean/synthetic-category-theory/section/groupoids-and-animae/index.html","Groupoids and animae"]],"/synthetic-category-theory/chapter/constructions-of-categories/":[["/lean/synthetic-category-theory/chapter/constructions-of-categories/index.html","Chapter 3 in Lean"]],"/synthetic-category-theory/section/constructions-of-categories/subcategories/":[["/lean/synthetic-category-theory/section/subcategories/index.html","Subcategories and full subcategories"]],"/synthetic-category-theory/section/constructions-of-categories/full-subcategories/":[["/lean/synthetic-category-theory/section/subcategories/index.html","Subcategories and full subcategories"]],"/synthetic-category-theory/section/constructions-of-categories/localizations/":[["/lean/synthetic-category-theory/section/localizations/index.html","Localizations"],["/lean/synthetic-category-theory/section/geometric-realizations/index.html","Geometric realizations"]],"/synthetic-category-theory/section/constructions-of-categories/geometric-realizations/":[["/lean/synthetic-category-theory/section/geometric-realizations/index.html","Geometric realizations"]],"/synthetic-category-theory/section/constructions-of-categories/dependent-products-along-exponentiable-functors/":[["/lean/synthetic-category-theory/section/dependent-products/index.html","Dependent products"],["/lean/synthetic-category-theory/section/slice-categories/index.html","Slice categories"]],"/synthetic-category-theory/section/constructions-of-categories/slice-categories/":[["/lean/synthetic-category-theory/section/slice-categories/index.html","Slice categories"]],"/synthetic-category-theory/chapter/cartesian-and-cocartesian-fibrations/":[["/lean/synthetic-category-theory/chapter/cartesian-and-cocartesian-fibrations/index.html","Chapter 4 in Lean"]],"/synthetic-category-theory/section/cartesian-and-cocartesian-fibrations/directed-pullbacks/":[["/lean/synthetic-category-theory/section/directed-pullbacks/index.html","Directed pullbacks"],["/lean/synthetic-category-theory/section/left-right-fibrations/index.html","Left and right fibrations"]],"/synthetic-category-theory/section/cartesian-and-cocartesian-fibrations/adjunctions/":[["/lean/synthetic-category-theory/section/directed-pullbacks/index.html","Directed pullbacks"],["/lean/synthetic-category-theory/section/adjunctions/index.html","Adjunctions"],["/lean/synthetic-category-theory/section/adjoint-sections/index.html","Adjoint sections and universal objects"],["/lean/synthetic-category-theory/section/relative-adjunctions/index.html","Relative adjunctions and transport adjunctions"]],"/synthetic-category-theory/section/cartesian-and-cocartesian-fibrations/cartesian-and-cocartesian-fibrations/":[["/lean/synthetic-category-theory/section/directed-pullbacks/index.html","Directed pullbacks"],["/lean/synthetic-category-theory/section/cartesian-fibrations/index.html","Cartesian and cocartesian fibrations"],["/lean/synthetic-category-theory/section/pointwise-criteria/index.html","Pointwise criteria for cocartesian morphisms"],["/lean/synthetic-category-theory/section/fiberwise-criteria/index.html","Fiberwise criteria for fibrations"]],"/synthetic-category-theory/section/cartesian-and-cocartesian-fibrations/left-and-right-fibrations/":[["/lean/synthetic-category-theory/section/left-right-fibrations/index.html","Left and right fibrations"]],"/synthetic-category-theory/section/cartesian-and-cocartesian-fibrations/slice-categories/":[["/lean/synthetic-category-theory/section/slices-over-a-base/index.html","Slice categories"]],"/synthetic-category-theory/section/cartesian-and-cocartesian-fibrations/the-source-and-target-fibrations/":[["/lean/synthetic-category-theory/section/cartesian-fibrations/index.html","Cartesian and cocartesian fibrations"],["/lean/synthetic-category-theory/section/universal-arrows-and-adjoints/index.html","Universal arrows and adjoints"]],"/synthetic-category-theory/section/cartesian-and-cocartesian-fibrations/cocartesian-functors/":[["/lean/synthetic-category-theory/section/cocartesian-functors/index.html","Cocartesian functors"],["/lean/synthetic-category-theory/section/fiberwise-criteria/index.html","Fiberwise criteria for fibrations"]],"/synthetic-category-theory/section/cartesian-and-cocartesian-fibrations/locally-cocartesian-fibrations/":[["/lean/synthetic-category-theory/section/cocartesian-functors/index.html","Cocartesian functors"],["/lean/synthetic-category-theory/section/pointwise-criteria/index.html","Pointwise criteria for cocartesian morphisms"]],"/synthetic-category-theory/chapter/synthetic-categories-and-contexts/":[["/lean/synthetic-category-theory/chapter/synthetic-categories-and-contexts/index.html","Chapter 5 in Lean"]],"/synthetic-category-theory/section/synthetic-categories-and-contexts/categories-in-anima-contexts/":[["/lean/synthetic-category-theory/section/categories-in-context/index.html","Categories in anima contexts"],["/lean/synthetic-category-theory/section/dependent-products-and-sums/index.html","Dependent products and sums"]],"/synthetic-category-theory/section/synthetic-categories-and-contexts/dependent-products-and-sums/":[["/lean/synthetic-category-theory/section/dependent-products-and-sums/index.html","Dependent products and sums"]],"/synthetic-category-theory/section/synthetic-categories-and-contexts/categories-over-an-anima/":[["/lean/synthetic-category-theory/section/dependent-products-and-sums/index.html","Dependent products and sums"],["/lean/synthetic-category-theory/section/categories-over-an-anima/index.html","Categories over an anima"],["/lean/synthetic-category-theory/section/sections-and-totals/index.html","Terms, sections and total categories"],["/lean/synthetic-category-theory/section/changing-the-context/index.html","Changing the context"],["/lean/synthetic-category-theory/section/functoriality-of-universals/index.html","Functoriality of universals"],["/lean/synthetic-category-theory/section/universal-arrows-and-adjoints/index.html","Universal arrows and adjoints"]],"/synthetic-category-theory/section/synthetic-categories-and-contexts/changing-the-context/":[["/lean/synthetic-category-theory/section/categories-over-an-anima/index.html","Categories over an anima"],["/lean/synthetic-category-theory/section/changing-the-context/index.html","Changing the context"]],"/synthetic-category-theory/chapter/functoriality-of-universals/":[["/lean/synthetic-category-theory/chapter/functoriality-of-universals/index.html","Chapter 6 in Lean"]],"/synthetic-category-theory/section/functoriality-of-universals/functoriality-of-universals/":[["/lean/synthetic-category-theory/section/functoriality-of-universals/index.html","Functoriality of universals"],["/lean/synthetic-category-theory/section/pointwise-criteria/index.html","Pointwise criteria for cocartesian morphisms"],["/lean/synthetic-category-theory/section/fundamental-theorem/index.html","The Fundamental Theorem"],["/lean/synthetic-category-theory/section/subcategories-and-conservative-functors/index.html","Subcategories and conservative functors"]],"/synthetic-category-theory/section/functoriality-of-universals/the-fundamental-theorem-of-category-theory/":[["/lean/synthetic-category-theory/section/functoriality-of-universals/index.html","Functoriality of universals"],["/lean/synthetic-category-theory/section/fundamental-theorem/index.html","The Fundamental Theorem"]],"/synthetic-category-theory/section/functoriality-of-universals/subcategories-and-conservative-functors/":[["/lean/synthetic-category-theory/section/functoriality-of-universals/index.html","Functoriality of universals"],["/lean/synthetic-category-theory/section/subcategories-and-conservative-functors/index.html","Subcategories and conservative functors"]],"/synthetic-category-theory/section/functoriality-of-universals/universal-arrows-and-adjoints/":[["/lean/synthetic-category-theory/section/pointwise-criteria/index.html","Pointwise criteria for cocartesian morphisms"],["/lean/synthetic-category-theory/section/universal-arrows-and-adjoints/index.html","Universal arrows and adjoints"]],"/synthetic-category-theory/section/functoriality-of-universals/pointwise-and-fiberwise-criteria-for-fibrations/":[["/lean/synthetic-category-theory/section/pointwise-criteria/index.html","Pointwise criteria for cocartesian morphisms"],["/lean/synthetic-category-theory/section/universal-arrows-and-adjoints/index.html","Universal arrows and adjoints"],["/lean/synthetic-category-theory/section/fiberwise-criteria/index.html","Fiberwise criteria for fibrations"],["/lean/synthetic-category-theory/section/relative-adjunctions/index.html","Relative adjunctions and transport adjunctions"]],"/synthetic-category-theory/section/synthetic-categories-and-contexts/exercises-chapter-5/":[["/lean/synthetic-category-theory/section/universal-arrows-and-adjoints/index.html","Universal arrows and adjoints"]],"/synthetic-category-theory/section/functoriality-of-universals/relative-adjunctions/":[["/lean/synthetic-category-theory/section/fiberwise-criteria/index.html","Fiberwise criteria for fibrations"],["/lean/synthetic-category-theory/section/relative-adjunctions/index.html","Relative adjunctions and transport adjunctions"]]} : {};
   const route=location.pathname.replace(/index\.html$/,'');
   const chapterLinks=destinations[route];
   let cross;
   if(chapterLinks){
     const many=chapterLinks.length>1;
     cross=document.createElement(many?'details':'p');cross.className='rs-cross';
     if(many){
       const summary=document.createElement('summary');
       summary.textContent='Lean companion · '+chapterLinks.length+' sections';
       cross.append(summary);
       const title=find('h1')?.textContent.trim();
       chapterLinks.sort((a,b)=>Number(b[1]===title)-Number(a[1]===title));
     }
     for(const [href,title] of chapterLinks){
       const link=document.createElement('a');link.href=href;
       link.textContent=!many&&route.includes('/section/')?'Lean companion · '+title:title;
       cross.append(link);
     }
     (find('.reader-heading')||find('.site-header')).append(cross);
   }
   function syncLean(){
     const yes=window.LeanConsent?.allowed()??(read('notes-reader:synthetic-category-theory:v1:lean-consent')==='on');
     showLean.checked=yes;
     root.dataset.leanLinks=yes?'on':'off';
     if(collection)collection.hidden=!yes;
     if(cross)cross.hidden=!yes;
   }
   function initLean(){
     if(window.LeanConsent)return;
     body.insertAdjacentHTML('beforeend',"<dialog id=\"lean-consent\" aria-labelledby=\"lean-consent-title\" aria-describedby=\"lean-consent-provenance lean-consent-limits\">\n  <h2 id=\"lean-consent-title\">AI-generated content</h2>\n  <p id=\"lean-consent-provenance\">You are about to enter a part of Animarium containing AI-generated material. Both the Lean formalization as well as the accompanying mathematical explanations were generated autonomously, with minimal human involvement.</p>\n  <p id=\"lean-consent-limits\">While Lean checks the formal proofs, it does not check their assumptions, the accompanying explanations, or whether the formal statements faithfully represent the intended mathematics.</p>\n  <a href=\"/lean/\" target=\"_blank\" rel=\"noopener\">Read more about this experiment</a>\n  <div class=\"lean-consent-actions\"><button type=\"button\" data-cancel autofocus>Cancel</button><button type=\"button\" data-continue>I understand, continue</button></div>\n</dialog>");
     // Shared by the SCT book links, the authored About page's file viewer and the Lean reader.
(() => {
  "use strict";
  const key = "notes-reader:synthetic-category-theory:v1:lean-consent";
  const dialog = document.getElementById("lean-consent");
  const reading = document.getElementById("lean-reading");
  const intro = dialog.querySelector("a").href;
  const companion = false;
  let pageOnly = false;
  let pending;

  function allowed() {
    try { return pageOnly || localStorage.getItem(key) === "on"; }
    catch { return pageOnly; }
  }

  function update() {
    document.querySelectorAll(".lean-withdraw").forEach(button => { button.hidden = !allowed(); });
    window.dispatchEvent(new Event("lean-consent-change"));
  }

  function request() {
    if (allowed()) return Promise.resolve(true);
    if (!pending) {
      pending = new Promise(resolve => {
        dialog.addEventListener("close", () => {
          pending = null;
          resolve(allowed());
        }, { once: true });
      });
      dialog.showModal();
    }
    return pending;
  }
  window.LeanConsent = { allowed, request };

  dialog.querySelector("[data-cancel]").addEventListener("click", () => dialog.close());
  dialog.querySelector("[data-continue]").addEventListener("click", () => {
    try { localStorage.setItem(key, "on"); } catch { pageOnly = true; }
    update();
    dialog.close();
  });
  // Escape uses the native dialog cancel behavior. Keep the underlying settings panel stationary.
  dialog.addEventListener("keydown", event => event.stopPropagation());
  dialog.addEventListener("click", event => event.stopPropagation());

  function leave() {
    // Drop any open code panel or file browser as well as the current reading.
    document.body.hidden = true;
    location.replace(intro);
  }
  document.addEventListener("click", event => {
    if (!event.target.closest(".lean-withdraw")) return;
    pageOnly = false;
    try { localStorage.removeItem(key); } catch { /* No persistent storage. */ }
    update();
    if (companion) leave();
  });

  // Refresh open tabs and pages restored by Back/Forward, including a storage clear.
  function sync() {
    update();
    if (allowed() && dialog.open) dialog.close();
    if (companion && !allowed() && document.body.hasAttribute("data-lean-accepted")) leave();
    else document.body.hidden = false;
  }
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) sync();
  });
  window.addEventListener("pagehide", event => {
    if (event.persisted && companion) document.body.hidden = true;
  });
  window.addEventListener("pageshow", event => { if (event.persisted) sync(); });

  update();
  if (reading) request().then(ok => {
    if (!ok) return leave();
    document.body.dataset.leanAccepted = "";
    document.title = reading.dataset.title;
    const content = document.importNode(reading.content, true);
    // Dynamic scripts default to async. The reader shell must precede its adapter.
    for (const script of content.querySelectorAll("script[src]")) script.async = false;
    reading.replaceWith(content);
    update();
    // The browser may have looked for the fragment while the template was still inert.
    if (location.hash) {
      let id = location.hash.slice(1);
      try { id = decodeURIComponent(id); } catch { /* Literal fragment. */ }
      document.getElementById(id)?.scrollIntoView();
    }
  });
})();

   }
   showLean.onchange=async()=>{
     const on=showLean.checked;
     showLean.checked=false;
     initLean();
     if(on){
       const dialog=find('#lean-consent');
       const heading=dialog.querySelector('h2'),previous=heading.textContent;
       heading.textContent='Show Lean companion?';
       const provenance=dialog.querySelector('#lean-consent-provenance');
       const original=provenance.textContent;
       provenance.textContent=original.replace('You are about to enter a part of Animarium containing AI-generated material.',
         'The Lean companion will appear under Formalizations on the Animarium homepage. Links to the formalization will appear in Synthetic Category Theory.');
       const ok=await window.LeanConsent.request();
       heading.textContent=previous;provenance.textContent=original;
       if(ok)expand(false,true);else showLean.focus({preventScroll:true});
     }else{
       // Use the reader's own withdrawal handler, including its page-only state.
       const withdraw=document.createElement('button');
       withdraw.hidden=true;withdraw.className='lean-withdraw';body.append(withdraw);
       withdraw.click();withdraw.remove();
     }
     syncLean();
   };
   window.addEventListener('lean-consent-change',syncLean);
   window.addEventListener('storage',syncLean);
   window.addEventListener('pageshow',syncLean);
   syncLean();
   const skip=find('.skip-link');
   if(skip)skip.after(dock);else body.prepend(dock);
   body.dataset.readerDock='';
   const box=local('#rs-ai'),navigation=local('#rs-navigation');
   box.setAttribute('aria-describedby','rs-ai-scope');
   let enabled=read(consent)==='yes'||!!(home&&!home.hidden)||ai;
   let currentProof,currentNav;
   function remember(k,v){
     if(!save(prefix+k,v))local('.rs-status').textContent='Storage unavailable. Changes apply to this page.';
   }
   function choose(key,value){
     const el=local('input[name="rs-'+key+'"][value="'+value+'"]');
     if(el)el.checked=true;
   }
   function proofMode(value,force=false){
     if(value!=='collapsed')value='displayed';
     choose('proof',value);
     if(!force&&currentProof===value)return;
     currentProof=value;
     if(ai)for(const d of document.querySelectorAll('details.argument'))d.open=value==='displayed';
     else if(lean){
       body.dataset.proofMode=value;
       for(const proof of document.querySelectorAll('details.lean-proof')){
         proof.open=value==='displayed'||(!force&&!!proof.querySelector(':target'));
       }
     }
     else if(force||body.dataset.proofMode!==value)nativeProof(value)?.click();
   }
   function showNav(value,force=false){
     navigation.checked=value;
     if(!force&&value===currentNav)return;
     currentNav=value;
     if(ai){
       const aside=find('.reading aside');
       if(aside)aside.hidden=!value;
       body.classList.toggle('rs-no-nav',!value);
     }else if(nav&&nav.checked!==value){
       nav.checked=value;nav.dispatchEvent(new Event('change',{bubbles:true}));
     }
   }
   function refresh(){
     const val=theme();paint(val);choose('theme',val);
     proofMode(get('proof',body.dataset.proofMode||'displayed'));
     showNav(get('navigation',String(nav?.checked??true))==='true');
     box.checked=enabled;
   }
   function expand(open,focus=false){
     panel.hidden=!open;trigger.setAttribute('aria-expanded',String(open));
     if(focus)trigger.focus({preventScroll:true});
   }
   trigger.onclick=()=>expand(panel.hidden);
   local('#rs-close').onclick=()=>expand(false,true);
   document.addEventListener('pointerdown',event=>{
     if(!dock.contains(event.target)&&!event.target.closest('dialog'))expand(false);
   });
   document.addEventListener('focusin',event=>{
     if(!dock.contains(event.target)&&!event.target.closest('dialog'))expand(false);
   });
   document.addEventListener('keydown',event=>{
     if(event.key==='Escape'&&!panel.hidden&&!find('dialog[open]')){
       event.preventDefault();event.stopPropagation();expand(false,true);
     }
   },true);
   panel.addEventListener('change',({target:t})=>{
     if(t.name==='rs-theme'){paint(t.value);remember('theme',t.value)}
     if(t.name==='rs-proof'){proofMode(t.value,true);remember('proof',t.value)}
     if(t===navigation){showNav(t.checked,true);remember('navigation',String(t.checked))}
   });
   function consentChanged(yes){
     enabled=yes;box.checked=yes;
     window.dispatchEvent(new CustomEvent('animarium-ai-change',{detail:yes}));
   }
   function request(){
     // The homepage and direct reader visits retain their distinct notices.
     let dialog=find('#ai-consent');
     if(!dialog){
       dialog=document.createElement('dialog');
       dialog.id='rs-consent';
       dialog.setAttribute('aria-labelledby','rs-question');
       dialog.innerHTML=`<h2 id="rs-question">Show AI-generated mathematics?</h2>
       <p>Articles and chapters written by AI will appear in a separate list on the Animarium homepage. You can then choose what to read.</p>
       <p>AI-generated texts will always be marked as such on the top of the page, and can also be recognized by their blue background.</p>
       <p>You can withdraw consent in Settings at any time. The Lean companion has its own setting.</p>
       <form method="dialog"><button autofocus value="cancel">Cancel</button><button value="yes">Show texts</button></form>`;
       body.append(dialog);
       dialog.addEventListener('close',()=>{
         if(dialog.returnValue==='yes'){
           if(save(consent,'yes'))consentChanged(true);
           else local('.rs-status').textContent='Storage unavailable. Open the collection from the homepage.';
         }
         dialog.remove();
       },{once:true});
     }
     dialog.addEventListener('close',()=>{
       if(!enabled)box.focus({preventScroll:true});else expand(false,true);
     },{once:true});
     dialog.showModal();
   }
   box.onchange=()=>{
     if(box.checked){box.checked=false;request()}
     else{
       save(consent,null);consentChanged(false);
     }
   };
   window.addEventListener('animarium-ai-change',e=>{enabled=e.detail;box.checked=enabled});
   window.addEventListener('storage',e=>{
     if(e.key===null||e.key===consent){
       enabled=read(consent)==='yes';box.checked=enabled;
       if(enabled)find('#rs-consent[open]')?.close();
     }
     if(e.key===null||e.key.startsWith(prefix))refresh();
   });
   window.addEventListener('pageshow',e=>{
     if(e.persisted){enabled=read(consent)==='yes';refresh();expand(false)}
   });
   refresh();
 }
 function whenReady(){
   // An already-consented visit can import the template before DOMContentLoaded.
   const script=find('script[src$="/companion.js"]');
   if(script&&!find('#lean-wrap + .lean-comments')){
     script.addEventListener('load',mount,{once:true});
     script.addEventListener('error',mount,{once:true});
   }else mount();
 }
 function start(){
   if(!find('#ai-reading,#lean-reading'))return whenReady();
   const watch=new MutationObserver(()=>{
     if(find('#ai-reading,#lean-reading'))return;
     watch.disconnect();
     whenReady();
   });
   watch.observe(document.body,{childList:true});
 }
 window.addEventListener('DOMContentLoaded',start,{once:true});
})();
