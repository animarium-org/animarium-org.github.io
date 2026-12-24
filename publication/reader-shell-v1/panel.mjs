// Static site layer. The same transform is used for refreshed and newly staged editions.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(f,'utf8').replaceAll('\r','');
const json=f=>JSON.parse(read(f));
const companion='lean/synthetic-category-theory/';
const metadata=companion+'_meta/companion-links.json';
const resources='<link rel="stylesheet" href="/assets/reader-settings.css"><script src="/assets/reader-settings.js"></script>';
export function includePanel(html){
 if(html.includes('/assets/reader-settings.js')||!html.includes('</head>'))return html;
 if(!/reader-shell-v1\/style.css|class="utility-dock"|companion-page|data-lean-root|data-notes-reader=/.test(html))return html;
 return html.replace('</head>',resources+'</head>');
}
export function generateSettings(root){
 const source=f=>read(path.join(root,f));
 const {dialog,links,revision}=json(path.join(root,metadata));
 assert.equal(json(path.join(root,companion+'companion-index.json')).revision,revision);
 const consent=source(companion+'_assets/settings-consent.js');
 const panel=source('publication/reader-shell-v1/settings.js')
  .replace("/* LEAN_DIALOG */''",()=>JSON.stringify(dialog))
  .replace('/* LEAN_CONSENT */',()=>consent)
  .replace('/* BOOK_LINKS */{}',()=>JSON.stringify(links));
 assert(!panel.includes('/* LEAN_'));
 fs.writeFileSync(path.join(root,'assets/reader-settings.js'),panel);
 fs.writeFileSync(path.join(root,'assets/reader-settings.css'),source('publication/reader-shell-v1/settings.css')+'\n'+source(companion+'_assets/consent.css')+'\n'+source(companion+'_assets/book-links.css'));
}
function bookLinks(html,links){
 // Replace the previous companion's paragraphs without replacing the surrounding manuscript.
 html=html.replace(/<p class="lean-formalized">[\s\S]*?<\/p>/g,'');
 for(const {label,line} of links){
   const marker='id="'+label+'"';
   assert.equal(html.split(marker).length,2,label);
   const tags=/<\/?div\b[^>]*>/g;
   tags.lastIndex=html.lastIndexOf('<div',html.indexOf(marker));
   let level=0,m;
   while((m=tags.exec(html))){
     level+=m[0].startsWith('</')?-1:1;
     if(level===0)break;
   }
   assert(m,'Missing manuscript block '+label);
   html=html.slice(0,tags.lastIndex)+line+html.slice(tags.lastIndex);
 }
 return html;
}
function related(html,route,entries){
 for(const {Tag,Label} of entries){
   if(html.includes('data-restored-ai href="/tag/'+Tag+'/'))continue;
   const link='<a hidden data-restored-ai href="/tag/'+Tag+'/">AI-generated exposition · Tag '+Tag+'</a>';
   if(route.Status==='tombstone'){
     assert(html.includes('</main>'));
     html=html.replace('</main>',link+'</main>');
   }else{
     const marker='id="'+Label+'"', end=html.indexOf('</aside>',html.indexOf(marker));
     assert(html.includes(marker)&&end>0,Label);
     html=html.slice(0,end)+' '+link+html.slice(end);
   }
 }
 return html.includes('/publication/ai-reader-v1/related.js')?html:html.replace('</body>','<script src="/publication/ai-reader-v1/related.js"></script></body>');
}
export function installPanel(root,stage,ledger){
 if(!fs.existsSync(path.join(root,'assets/reader-settings.js')))return;
 const sct=ledger.WorkId==='synthetic-category-theory';
 const pairs=sct?json(path.join(root,metadata)).readerLinks:{};
 const pending=new Set(Object.keys(pairs));
 const historical=path.join(root,'publication/historical-ai-entries.json');
 const registry=fs.existsSync(historical)?json(historical):null;
 const former=registry?.Source===ledger.WorkId?registry.Entries:[];
 const notices=new Map();
 for(const route of ledger.Routes){
   const matches=former.filter(e=>route.Fragments?.some(f=>f.Id===e.Label&&f.Status==='tombstone'));
   if(matches.length)notices.set(route.Path.slice(ledger.PublicBase.length)+'index.html',{route,matches});
 }
 for(const item of fs.readdirSync(stage,{recursive:true,withFileTypes:true})){
   if(!item.isFile()||item.name!=='index.html')continue;
   const file=path.join(item.parentPath,item.name),page=path.relative(stage,file).replaceAll('\\','/');
   const before=read(file);
   let after=includePanel(before);
   if(pairs[page]||sct&&after.includes('class="lean-formalized"')){
     after=bookLinks(after,pairs[page]||[]);
     pending.delete(page);
   }
   const notice=notices.get(page);
   if(notice)after=related(after,notice.route,notice.matches);
   if(after!==before)fs.writeFileSync(file,after);
 }
 assert.equal(pending.size,0,'Missing SCT pages '+[...pending].slice(0,3));
}
