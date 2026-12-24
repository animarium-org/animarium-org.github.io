import assert from 'node:assert/strict';
import fs from 'node:fs';
import {server} from './serve-local.mjs';
import {launchBrowser,waitFor} from './reader-shell-v1/browser-harness.mjs';
const json=f=>JSON.parse(fs.readFileSync('publication/'+f+'.json','utf8'));
const {Source,WorkId,Chapter,PreviousWork,Entries,Proofs}=json('bimodules-links');
const work='/'+WorkId+'/',base=work+Chapter+'/',sht='/'+Source+'/';
const tags=new Map(json('entry-tags').Tags);
const article=json('locks/'+WorkId).Routes.filter(r=>r.Path.startsWith(base)||Entries.some(e=>e.Target===r.Path));
const previous=json('locks/'+PreviousWork).Routes;
const book=json('locks/'+Source).Routes;
const html=url=>fs.readFileSync('.'+url+'index.html','utf8');
const redirects=book.filter(r=>article.some(a=>a.Path===r.Target));
const full=!process.argv.includes('--article-only');
if(full){
 assert.equal(redirects.length,29);
 assert.equal(previous.length,30);
 assert.equal(article.length,30);
 assert.equal(article.filter(p=>p.Kind==='section').length,6);
 for(const r of [...redirects,...previous]){
   const dest=article.find(a=>a.Path===r.Target&&a.Status==='live');
   assert(dest&&html(r.Path).includes('href="'+r.Target+'"'),r.Path);
   for(const f of r.Fragments){
     assert(html(r.Path).includes(f.Target),f.Id);
     assert(article.some(p=>p.Fragments.some(g=>g.Status==='live' && p.Path+'#'+g.Id===f.Target)),f.Target);
   }
 }
 assert.equal(Entries.length,22);
 for(const {Tag,Target} of Entries)assert.equal(tags.get(Tag),Target);
 for(const n of Proofs){
   const entry=book.find(p=>p.Path===tags.get(n.source));
   const pages=book.filter(p=>p.Status==='live' && ['entry','section'].includes(p.Kind) && p.Fragments.some(f=>f.Id===entry.Fragments[0].Id));
   assert.equal(pages.length,2);
   for(const {Path} of pages){
     const t=html(Path).split('<template data-optional-proof="'+n.source+'">')[1]?.split('</template>')[0];
     assert(t?.includes('href="'+n.href+'"')&&t.includes(n.note),Path);
   }
 }
 console.log(redirects.length+previous.length,'redirects,',[...redirects,...previous].reduce((n,r)=>n+r.Fragments.length,0),'anchors and both presentations of',Proofs.length,'notes verified.');
}
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await launchBrowser(origin+'/');
 const {send,evaluate,errors}=browser;
 const until=(expr,desc)=>waitFor(async()=>{try{return await evaluate(expr)}catch{return false}},desc,30000);
 const go=async(url,to=url)=>{
   await send('Page.navigate',{url:origin+url});
   await until('location.href==='+JSON.stringify(origin+to)+' && document.readyState==="complete"',url+' → '+to);
 };
 await until("document.getElementById('ai-collection')?.hidden===true","collection hidden");
 if(full){
   await go(tags.get('01K8'));
   assert(await evaluate('!!document.querySelector("template[data-optional-proof]")&&!document.querySelector(".ai-proof-note")'));
   await go(sht+'chapter/more-on-algebras-and-modules/#chapter-authorship',base+'#authorship');
 }else await go(base);
 await until('document.querySelector("#ai-consent")?.open && !document.querySelector("h1")','direct link consent');
 await evaluate('document.querySelector("[data-ai-continue]").click()');
 await until('document.getElementById("authorship") && document.querySelector("mjx-container") && !document.querySelector("[aria-busy]")','author and article');
 assert(await evaluate('document.querySelector("#authorship").innerText.includes("not yet been independently verified")'));
 if(full){
   await go('/'+PreviousWork+'/#references',base+'modules-over-a-commutative-algebra/#references');
   await go('/'+PreviousWork+'/entry/bimodules-and-linear-functors/',tags.get('01KB'));
 }
 await go('/');
 assert(await evaluate('!document.querySelector("#ai-collection").hidden && !!document.querySelector("#ai-collection a[href=\\\"'+base+'\\\"]")'));
 await go('/tag/01KB/',tags.get('01KB'));
 await until('document.querySelector("[data-entry-links] button") && document.querySelector("mjx-container")','entry links');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 for(const page of article.filter(p=>p.Kind==='section')){
   const target=page.Path+(page.Path.endsWith('/the-eilenberg-watts-theorem/')?'#spectral-eilenberg-watts':'');
   await go(target);
   await until('document.querySelector("article mjx-container") && !document.querySelector("article[aria-busy]")',target);
   assert(await evaluate('!document.querySelector("mjx-merror") && document.documentElement.scrollWidth <= innerWidth+1 && Array.from(document.images).every(i=>i.naturalWidth>0)'),target);
 }
 await send('Emulation.clearDeviceMetricsOverride');
 await go(base+'pdf/');
 await until('document.querySelector("iframe")?.src.startsWith("blob:")','consented PDF');
 if(full){
   await go(tags.get('015Y'));
   await until('document.querySelector(".ai-proof-note a[href$=spectral-eilenberg-watts]")!==null','second Eilenberg–Watts proof');
   await evaluate('localStorage.removeItem("animarium:ai-mathematics:v1:consent");window.dispatchEvent(new CustomEvent("animarium-ai-change",{detail:false}))');
   assert(await evaluate('!document.querySelector(".ai-proof-note")'));
   await go(base+'pdf/');
   assert(await evaluate('document.querySelector("#ai-consent").open&&!document.querySelector("iframe")'));
 }
 assert.deepEqual(errors,[]);
 console.log('Browser consent, article links, tags, mobile sections, formulas, diagrams and PDF passed.');
} catch(e) {
 console.error(await browser?.evaluate('JSON.stringify([location.href,document.title,document.body.innerText.slice(0,130)])').catch(()=>''),browser?.errors.slice(0,2));
 throw e;
} finally{
 await browser?.close();
 server.closeAllConnections();
 server.close();
}
