const {contextBridge,ipcRenderer:r,webUtils}=require('electron');
contextBridge.exposeInMainWorld('api',{
 skillList:()=>r.invoke('skills:list'),skillInstall:u=>r.invoke('skills:install',u),onSkillProgress:f=>r.on('skills:progress',(_,m)=>f(m)),skillCreate:o=>r.invoke('skills:create',o),skillRemove:n=>r.invoke('skills:remove',n),skillOpen:()=>r.invoke('skills:open'),
 pathOf:f=>{try{return webUtils.getPathForFile(f)}catch{return ''}},cfgGet:()=>r.invoke('cfg:get'),cfgSet:c=>r.invoke('cfg:set',c),chatsGet:()=>r.invoke('chats:get'),chatsSet:v=>r.send('chats:set',v),
 projGet:()=>r.invoke('proj:get'),projSet:v=>r.send('proj:set',v),title:t=>r.invoke('claude:title',t),
 read:(p,b)=>r.invoke('file:read',p,b),write:(p,t)=>r.invoke('file:write',p,t),reveal:p=>r.invoke('file:ext',p),
 pick:()=>r.invoke('pick'),openDir:p=>r.invoke('open:dir',p),test:()=>r.invoke('claude:test'),send:o=>r.send('claude:send',o),stop:id=>r.send('claude:stop',id),answer:(id,rid,ok)=>r.send('claude:answer',id,rid,ok),exportChat:(n,t)=>r.invoke('chat:export',n,t),
 onEv:f=>r.on('claude:ev',(_,id,e)=>f(id,e)),onDone:f=>r.on('claude:done',(_,id,c,e)=>f(id,c,e))});
