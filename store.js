const fs=require('fs'),path=require('path'),crypto=require('crypto');
module.exports=(dir,rd,wr)=>{
 const C=path.join(dir(),'chats'),I=path.join(dir(),'images'),seen=new Map(),names=new Map();
 const pack=u=>{if(!u.startsWith('data:'))return u;let n=names.get(u);if(!n){n=crypto.createHash('sha256').update(u).digest('hex')+'.img';names.set(u,n)}const f=path.join(I,n);if(!fs.existsSync(f)){fs.writeFileSync(f+'.tmp',u);fs.renameSync(f+'.tmp',f)}return 'img:'+n};
 const map=(c,f)=>({...c,messages:c.messages.map(m=>m.images?{...m,images:m.images.map(f)}:m)});
 const save=list=>{fs.mkdirSync(C,{recursive:true});fs.mkdirSync(I,{recursive:true});const ids=new Set();
  for(const c of list){ids.add(c.id);const o=map(c,pack),s=JSON.stringify(o);if(seen.get(c.id)!==s){wr('chats/'+c.id+'.json',o);seen.set(c.id,s)}}
  for(const id of [...seen.keys()])if(!ids.has(id)){for(const x of ['.json','.json.bak'])fs.rmSync(path.join(C,id+x),{force:true});seen.delete(id)}};
 const load=()=>{if(!fs.existsSync(C)){const old=rd('chats.json',[]);if(old.length){save(old);try{fs.renameSync(path.join(dir(),'chats.json'),path.join(dir(),'chats.json.migrated'))}catch{}}return old}
  let bad=false;const used=new Set(),out=[];
  for(const id of new Set(fs.readdirSync(C).map(n=>n.match(/^(.+)\.json(\.bak)?$/)?.[1]).filter(Boolean))){const o=rd('chats/'+id+'.json',null);if(!o){bad=true;continue}
   seen.set(id,JSON.stringify(o));out.push(map(o,u=>{if(!u.startsWith('img:'))return u;used.add(u.slice(4));try{return fs.readFileSync(path.join(I,u.slice(4)),'utf8')}catch{return u}}))}
  if(!bad&&fs.existsSync(I))for(const n of fs.readdirSync(I))if(!used.has(n))fs.rmSync(path.join(I,n),{force:true});
  return out};
 return{load,save}};
