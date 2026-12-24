// AI prose and the Lean formalization have independent consent.
(() => {
 const mathjax=document.currentScript?.dataset.mathjax || '/further-topics-in-higher-algebra/_assets/mathjax/tex-chtml.js';
 const key='animarium:ai-mathematics:v1:consent';
 let pageOnly=false;
 const read=()=>{try{return pageOnly||localStorage.getItem(key)==='yes'}catch{return pageOnly}};
 const announce=value=>window.dispatchEvent(new CustomEvent('animarium-ai-change',{detail:value}));
 const dlg=document.querySelector('#ai-consent');
 const template=document.querySelector('#ai-reading');
 const home=document.querySelector('#ai-collection');
 const pdf=document.body.hasAttribute('data-pdf');
 const guarded=!!template||pdf;
 let active=false, objectURL;
 function clear(){
   active=false;
   if(objectURL)URL.revokeObjectURL(objectURL);
   objectURL=null;
   if(guarded)document.body.hidden=true;
 }
 function leave(){
   clear();
   location.replace('/');
 }
 function reveal(){
   if(active)return;
   active=true;
   if(home){
     home.hidden=false;
     if(location.hash==='#ai-collection')home.scrollIntoView({block:'start'});
     return;
   }
   if(pdf){
     fetch(document.body.dataset.pdf)
      .then(resp=>{if(!resp.ok||!resp.headers.get('Content-Type').startsWith('application/pdf'))throw Error();return resp.blob()})
      .then(blob=>{
        if(!active)return;
        objectURL=URL.createObjectURL(blob);
        const frame=document.createElement('iframe');
        frame.title=document.querySelector('#download').download;frame.src=objectURL+location.hash;
        const download=document.querySelector('#download');
        download.href=objectURL;
        document.querySelector('#pdf-tools').hidden=false;
        document.body.append(frame);
      }).catch(()=>{document.querySelector('#pdf-error').hidden=false});
     return;
   }
   if(!template)return;
   // Older bookmarks address a fragment on the single-page chapter.
   const targets=document.getElementById('section-targets');
   if(targets){
     const routes=JSON.parse(targets.textContent);
     function followBookmark(){
       let id;try{id=decodeURIComponent(location.hash.slice(1))}catch{return false}
       if(!Object.hasOwn(routes,id))return false;
       location.replace(routes[id]+location.search+location.hash);
       return true;
     }
     if(followBookmark())return;
     addEventListener('hashchange',followBookmark);
   }
   document.title=template.dataset.title;
   template.replaceWith(document.importNode(template.content,true));
   document.dispatchEvent(new Event("animarium-reading-ready"));
   const fragment=()=>{let id;try{id=decodeURIComponent(location.hash.slice(1))}catch{return}
    const target=document.getElementById(id);
    if(target?.classList.contains('entry-text'))scrollTo(0,0);
    else target?.scrollIntoView({behavior:'instant'})};
   const menu=document.querySelector('#contents');
   menu?.addEventListener('click',e=>{if(e.target.closest('a')&&matchMedia('(max-width: 1050px)').matches)menu.open=false});
   const wide=matchMedia('(min-width: 1051px)');
   if(menu){
     menu.open=wide.matches;
     wide.addEventListener('change',()=>menu.open=wide.matches);
   }
   // Restore deep links after the equations and diagrams have their final dimensions.
   const article=document.querySelector('article.notes-page');
   const initialHash=location.hash;
   if(!/\\[([]/.test(article.textContent)){fragment();return}
   let moved=false;
   for(const event of ['wheel','touchstart','keydown','pointerdown'])
     addEventListener(event,()=>{moved=true},{once:true,passive:true});
   const typeset=new MutationObserver(()=>{
     if(!article.querySelector('mjx-container'))return;
     typeset.disconnect();
     requestAnimationFrame(async()=>{
       article.getBoundingClientRect();
       await Promise.all([document.fonts.ready,...Array.from(document.images,img=>img.decode().catch(()=>{}))]);
       article.removeAttribute('aria-busy');
       if(!moved&&initialHash===location.hash)fragment();
     });
   });
   article.setAttribute('aria-busy','true');
   typeset.observe(article,{childList:true,subtree:true});
   const script=document.createElement('script');
   script.src=mathjax;
   const fallback=()=>{article.removeAttribute('aria-busy');typeset.disconnect()};
   script.onerror=fallback;
   script.onload=()=>MathJax.startup.promise.catch(fallback);
   setTimeout(fallback,12000);
   document.head.append(script);
 }
 function sync(){
   if(read()){
     if(dlg.open)dlg.close();
     reveal();
   }else if(guarded){
     if(active)return leave();
     if(!dlg.open)dlg.showModal();
   }else if(home){
     active=false;home.hidden=true;
   }
 }
 document.addEventListener('click',e=>{
   if(e.target.closest('[data-ai-continue]')){
     try{localStorage.setItem(key,'yes')}catch{pageOnly=true}
     dlg.close();reveal();announce(true);home?.scrollIntoView({block:'start'});
   }
   if(e.target.closest('[data-ai-cancel]'))dlg.close();
   if(e.target.closest('[data-ai-withdraw]')){
     try{localStorage.removeItem(key)}catch{}
     pageOnly=false;announce(false);
   }
 });
 window.addEventListener('animarium-ai-change',e=>{
   if(!e.detail){pageOnly=false;if(guarded)leave();else sync()}
 });
 dlg.addEventListener('close',()=>{if(guarded&&!active&&!read())leave()});
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)sync()});
 window.addEventListener('pagehide',e=>{if(e.persisted&&guarded)document.body.hidden=true});
 window.addEventListener('pageshow',e=>{if(e.persisted){sync();if(read())document.body.hidden=false}});
 sync();
})();