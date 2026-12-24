import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {manageEntryTags} from './entry-tags.mjs';
const publication=path.dirname(fileURLToPath(import.meta.url));
const root=fs.mkdtempSync(path.join(os.tmpdir(),'animarium-history-'));
const read=f=>JSON.parse(fs.readFileSync(path.join(publication,f),'utf8'));
const put=(file,data)=>{
 const dest=path.join(root,file);
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 fs.writeFileSync(dest,JSON.stringify(data));
};
try{
 const file='historical-ai-entries.json',record=read(file);
 const registry=read('entry-tags.json');
 put('publication/entry-tags.json',registry);
 for(const name of fs.readdirSync(path.join(publication,'works')).filter(f=>f.endsWith('.json'))){
  const config=read('works/'+name);
  put('publication/works/'+name,config);
  if(config.WorkId===record.Source)put(config.Lockfile,read('../'+config.Lockfile));
  if(config.WorkId===record.WorkId){
   const contract=config.PublicDirectory+'/_meta/public-contract.json';
   put(contract,read('../'+contract));
  }
 }
 const check=()=>manageEntryTags(root,{check:true});
 for(const change of [
   e=>e.Label+='-different',
   e=>e.OriginalPath=e.OriginalPath.replace('/entry/','/chapter/'),
   e=>e.Target=record.Entries[1].Target,
 ]){
   const copy=structuredClone(record);
   change(copy.Entries[0]);
   put('publication/'+file,copy);
   assert.throws(check,/Invalid historical tag migration/);
 }
 put('publication/'+file,{...record,Aliases:{'018Y':record.Entries[0].Tag}});
 assert.throws(check,/Invalid historical alias/);
 put('publication/'+file,{...record,Entries:record.Entries.slice(1)});
 assert.throws(check,/crosses the A000 collection boundary/);
 console.log('Invalid label, source, destination, alias and missing authorization rejected.');
}finally{
 fs.rmSync(root,{recursive:true,force:true});
}
