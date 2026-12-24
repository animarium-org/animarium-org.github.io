// Static reader refresh. Run in an isolated release checkout. No network or deployment.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {directoryHash} from './publish-notes.mjs';
import {generateSettings,includePanel,installPanel} from './reader-shell-v1/panel.mjs';
import {validateReaderShell} from './reader-shell-v1/install.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const at=name=>path.join(root,name),read=name=>fs.readFileSync(name,'utf8'),json=name=>JSON.parse(read(name));
const snapshot=path.resolve(root,'../Synthetic Category Theory/Web/library-edition/output/companion/lean');
const candidate=path.join(snapshot,'synthetic-category-theory');
const index=json(path.join(candidate,'companion-index.json'));
const links=json(path.join(candidate,'_meta/companion-links.json'));
assert.equal(links.revision,index.revision);
assert(fs.existsSync(path.join(candidate,'_assets/focus-plan.js')));
assert(fs.existsSync(path.join(candidate,index.archive)));
validateReaderShell(candidate);
// Refuse to bless unrelated changes with a new ledger digest.
const folder=at('publication/locks');
const ledgers=fs.readdirSync(folder).filter(n=>n.endsWith('.json')).map(name=>{
 const file=path.join(folder,name),ledger=json(file);
 const edition=at(ledger.WorkId);
 assert.equal(ledger.PublicBase,'/'+ledger.WorkId+'/');
 assert.equal(directoryHash(edition),ledger.PublishedBundleSha256,'Unrecorded changes to '+ledger.WorkId);
 return {file,ledger,edition};
});
const stage=at('lean.__staging__');
assert(!fs.existsSync(stage),'Companion staging area already exists');
fs.cpSync(snapshot,stage,{recursive:true});
for(const f of fs.readdirSync(stage,{recursive:true,withFileTypes:true})){
 if(f.name!=='index.html')continue;
 const file=path.join(f.parentPath,f.name),before=read(file),after=includePanel(before);
 if(before!==after)fs.writeFileSync(file,after);
}
for(const items of Object.values(links.readerLinks))for(const {line} of items){
 const [,page,id]=line.match(/href="\/lean\/([^"#]+)#([^"]+)"/);
 assert(read(path.join(stage,page)).includes('id="'+id+'"'),page+'#'+id);
}
const previous=path.join(path.dirname(root),'lean-before-'+Date.now());
fs.renameSync(at('lean'),previous);
try{fs.renameSync(stage,at('lean'))}catch(error){fs.renameSync(previous,at('lean'));throw error}
generateSettings(root);
for(const rel of ['index.html','ai-use.html','about.html','impressum.html','archive/index.html','animae-and-identifications.html','404.html']){
 const file=at(rel);
 if(!fs.existsSync(file))continue;
 const html=read(file),next=includePanel(html);
 if(next!==html)fs.writeFileSync(file,next);
}
for(const {file,ledger,edition} of ledgers){
 installPanel(root,edition,ledger);
 const digest=directoryHash(edition);
 if(ledger.PublishedBundleSha256!==digest){
  fs.writeFileSync(file,read(file).replace(ledger.PublishedBundleSha256,digest));
 }
 console.log(ledger.WorkId,ledger.Routes.length,'locked routes',digest.slice(0,12));
}
console.log('Reader refreshed. Lean revision',index.revision);
