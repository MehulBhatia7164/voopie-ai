const {app,BrowserWindow,ipcMain,dialog,safeStorage,shell}=require('electron');
const path=require('path'),fs=require('fs'),os=require('os'),{spawn}=require('child_process');
const F=n=>path.join(app.getPath('userData'),n);
const load=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const rd=(n,d)=>{try{return load(F(n))}catch(e){if(e.code!=='ENOENT')try{fs.copyFileSync(F(n),F(n+'.corrupt-'+Date.now()))}catch{}try{return load(F(n+'.bak'))}catch{return d}}};
const wr=(n,v)=>{const f=F(n),t=f+'.tmp';fs.writeFileSync(t,JSON.stringify(v),{flush:true});try{load(f);fs.copyFileSync(f,f+'.bak')}catch{}fs.renameSync(t,f)};
const old=['Claude Code','claude-code-desktop'].map(n=>path.join(app.getPath('appData'),n)).find(d=>fs.existsSync(path.join(d,'config.json')));if(old)app.setPath('userData',old);
const proxy=require('./proxy');
// Claude Code ships inside the app, so nothing has to be installed separately.
const CLAUDE=path.join(path.dirname(require.resolve(`@anthropic-ai/claude-code-${process.platform}-${process.arch}/package.json`)),process.platform==='win32'?'claude.exe':'claude').replace('app.asar'+path.sep,'app.asar.unpacked'+path.sep);
const run=(a,c,e,cwd)=>spawn(CLAUDE,a,{cwd,env:e,windowsHide:true});
let sk;const skills=()=>sk||(sk=require('./skills')({root:path.join(app.getPath('documents'),'Voopie AI Skills')}));
async function setup(){const c=getCfg();if(c.format!=='openai')return{c,e:envFor(c)};
 if(!c.baseUrl||!c.model)throw new Error('Set the endpoint and model in Settings.');
 const p=await proxy.start({...c,extraFile:F('tool-extra.json')}),e=envFor({...c,apiKey:p.token,authMode:'bearer',baseUrl:p.url});
 e.ANTHROPIC_DEFAULT_HAIKU_MODEL=e.ANTHROPIC_SMALL_FAST_MODEL=c.model;return{c,e}}
const SAFE_TOOLS=new Set(['Read','Glob','Grep','LS','NotebookRead','TodoWrite','WebSearch']);
const SAFE_CMD=/^\s*(ls|dir|cat|type|pwd|cd|head|tail|wc|tree|where|which|whoami|date|git\s+(status|log|diff|show|branch)|node\s+-v|npm\s+-v)(\s|$)/i;
const safe=r=>SAFE_TOOLS.has(r.tool_name)||(r.tool_name==='Bash'&&typeof r.input?.command==='string'&&SAFE_CMD.test(r.input.command)&&!/[;&|<>`$()]|-delete|-exec/.test(r.input.command));
const procs=new Map();let win;
function getCfg(){const c={apiKey:'',baseUrl:'https://api.anthropic.com',authMode:'x-api-key',model:'',format:'anthropic',workdir:os.homedir(),permission:'acceptEdits',...rd('config.json',{})};
 if(c.enc){try{c.apiKey=safeStorage.decryptString(Buffer.from(c.enc,'base64'))}catch{c.apiKey=''}}else if(c.key)c.apiKey=c.key;
 delete c.enc;delete c.key;return c}
function envFor(c){const e={...process.env,DISABLE_AUTOUPDATER:'1'};['ANTHROPIC_API_KEY','ANTHROPIC_AUTH_TOKEN','ANTHROPIC_BASE_URL','ANTHROPIC_MODEL'].forEach(k=>delete e[k]);
 if(c.apiKey)e[c.authMode==='bearer'?'ANTHROPIC_AUTH_TOKEN':'ANTHROPIC_API_KEY']=c.apiKey;
 if(c.baseUrl)e.ANTHROPIC_BASE_URL=c.baseUrl.replace(/\/+$/,'');
 if(c.model)e.ANTHROPIC_MODEL=c.model;
 if(process.platform!=='win32'){const h=os.homedir();e.PATH=[e.PATH,'/usr/local/bin','/opt/homebrew/bin',h+'/.local/bin',h+'/.npm-global/bin',h+'/.claude/local'].join(':')}
 return e}
ipcMain.handle('cfg:get',()=>getCfg());
ipcMain.handle('cfg:set',(_,c)=>{const o={...c},k=o.apiKey;delete o.apiKey;delete o.enc;delete o.key;
 if(safeStorage.isEncryptionAvailable())o.enc=safeStorage.encryptString(k).toString('base64');else o.key=k;wr('config.json',o)});
let st;const store=()=>st||(st=require('./store')(()=>app.getPath('userData'),rd,wr));
ipcMain.handle('chats:get',()=>store().load());
ipcMain.on('chats:set',(_,v)=>store().save(v));
ipcMain.handle('chat:export',async(_,name,text)=>{const r=await dialog.showSaveDialog(win,{defaultPath:(name.replace(/[\\/:*?"<>|\x00-\x1f]/g,' ').trim()||'chat')+'.md',filters:[{name:'Markdown',extensions:['md']}]});if(r.canceled)return '';try{fs.writeFileSync(r.filePath,text);return ''}catch(e){return e.message}});
ipcMain.handle('proj:get',()=>rd('projects.json',[]));
ipcMain.on('proj:set',(_,v)=>wr('projects.json',v));
ipcMain.handle('file:read',(_,p,base)=>{try{const f=path.resolve(base,p);if(fs.statSync(f).size>2e6)return{error:'File is over 2 MB'};const t=fs.readFileSync(f,'utf8');return t.includes('\0')?{error:'Not a text file',path:f}:{path:f,text:t}}catch(e){return{error:e.message}}});
ipcMain.handle('file:write',(_,p,t)=>{try{fs.writeFileSync(p,t);return''}catch(e){return e.message}});
ipcMain.handle('file:ext',(_,p)=>shell.showItemInFolder(p));
ipcMain.handle('open:dir',async(_,p)=>{try{if(typeof p==='string'&&fs.statSync(p).isDirectory())return await shell.openPath(p)}catch{}return 'Folder not found'});
ipcMain.handle('pick',async()=>{const r=await dialog.showOpenDialog(win,{properties:['openDirectory']});return r.canceled?null:r.filePaths[0]});
const once=(prompt,ms)=>new Promise(async res=>{try{const{c,e}=await setup(),a=['-p','--max-turns','1'];if(c.model)a.push('--model',c.model);
 const p=run(a,c,e,os.homedir());let o='',er='';p.stdout.on('data',d=>o+=d);p.stderr.on('data',d=>er+=d);p.on('error',x=>er+=x.message);
 const t=setTimeout(()=>p.kill(),ms);p.on('close',code=>{clearTimeout(t);res({ok:code===0,out:(o+er).trim().slice(0,400)})});p.stdin.end(prompt)}catch(x){res({ok:false,out:x.message})}});
ipcMain.handle('claude:test',()=>once('Reply with OK',60000));
ipcMain.handle('claude:title',(_,t)=>once('Write a 3 to 6 word title, in the same language, for a chat that starts with the message below. Output only the title.\n\n'+t.slice(0,1000),60000));
ipcMain.on('claude:send',async(_,{id,prompt,images,sessionId,workdir,dirs})=>{try{
 const{c,e}=await setup(),a=['-p','--output-format','stream-json','--verbose','--include-partial-messages','--input-format','stream-json','--append-system-prompt','Always reply in the same language as the latest user message.'];
 if(sessionId)a.push('--resume',sessionId,'--fork-session');
 if(c.permission!=='bypassPermissions')a.push('--permission-prompt-tool','stdio');
 if(c.model)a.push('--model',c.model);
 if(c.permission!=='default')a.push('--permission-mode',c.permission);
 for(const d of dirs||[])a.push('--add-dir',d);
 for(const d of skills().pluginDirs())a.push('--plugin-dir',d);
 const p=run(a,c,e,workdir||os.homedir());
 procs.set(id,p);p.asks=new Map();p.stdin.on('error',()=>{});let buf='',err='';p.stdout.setEncoding('utf8');p.stderr.setEncoding('utf8');
 p.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);if(l)try{const j=JSON.parse(l);
  if(j.type==='control_request'){if(j.request.subtype==='can_use_tool'&&safe(j.request)){reply(p,{subtype:'success',request_id:j.request_id,response:{behavior:'allow',updatedInput:j.request.input}});continue}if(j.request.subtype==='can_use_tool')p.asks.set(j.request_id,j.request.input);else{reply(p,{subtype:'error',request_id:j.request_id,error:'Unsupported'});continue}}
  if(j.type==='result')p.stdin.end();
  win.webContents.send('claude:ev',id,j)}catch{}}});
 p.stderr.on('data',d=>err+=d);p.on('error',x=>err+=x.message);
 p.on('close',code=>{procs.delete(id);win.webContents.send('claude:done',id,code,err.trim())});
 const pics=(images||[]).map(u=>({type:'image',source:{type:'base64',media_type:u.slice(5,u.indexOf(';')),data:u.slice(u.indexOf(',')+1)}}));
 p.stdin.write(JSON.stringify({type:'user',message:{role:'user',content:[...pics,{type:'text',text:prompt}]}})+'\n')}catch(x){win.webContents.send('claude:done',id,1,x.message)}});
const reply=(p,response)=>p.stdin.write(JSON.stringify({type:'control_response',response})+'\n');
ipcMain.on('claude:answer',(_,id,rid,ok)=>{const p=procs.get(id),input=p?.asks.get(rid);if(!input)return;p.asks.delete(rid);reply(p,{subtype:'success',request_id:rid,response:ok?{behavior:'allow',updatedInput:input}:{behavior:'deny',message:'The user denied this action.'}})});
ipcMain.on('claude:stop',(_,id)=>{const p=procs.get(id);if(!p)return;process.platform==='win32'?spawn('taskkill',['/pid',String(p.pid),'/T','/F']):p.kill()});
const answer=async f=>{try{return{ok:true,skills:await f()}}catch(e){return{ok:false,error:e.message}}};
ipcMain.handle('skills:list',()=>answer(()=>skills().list()));
ipcMain.handle('skills:install',async(e,text)=>{try{return{ok:true,report:await skills().install(text,m=>e.sender.send('skills:progress',m))}}catch(x){return{ok:false,error:x.message}}});
ipcMain.handle('skills:create',(_,o)=>answer(()=>skills().create(o)));
ipcMain.handle('skills:remove',(_,n)=>answer(async()=>{await skills().remove(n,p=>shell.trashItem(p));return skills().list()}));
ipcMain.handle('skills:open',()=>{fs.mkdirSync(skills().root,{recursive:true});return shell.openPath(skills().root)});
app.whenReady().then(()=>{win=new BrowserWindow({width:1200,height:800,minWidth:760,minHeight:520,backgroundColor:'#17142b',title:'Voopie AI',icon:path.join(__dirname,'icon.ico'),autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js')}});
 win.loadFile('renderer/index.html');win.webContents.setWindowOpenHandler(({url})=>{if(/^https?:/i.test(url))shell.openExternal(url);return{action:'deny'}});win.webContents.on('will-navigate',e=>e.preventDefault())});
app.on('window-all-closed',()=>app.quit());
