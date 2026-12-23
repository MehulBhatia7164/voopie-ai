const $=s=>document.querySelector(s),esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
let renaming='',atts=[],cfg,chats=[],projects=[],cur,raf=0;const run={};
function inl(s){const k=[];s=esc(s).replace(/`([^`]+)`/g,(_,c)=>'\0'+(k.push(c)-1)+'\0');
 s=s.replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g,'$1<i>$2</i>').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g,'<a href="$2" target="_blank">$1</a>');
 return s.replace(/\0(\d+)\0/g,(_,i)=>'<code>'+k[i]+'</code>')}
function md(src){return src.split(/(```[\s\S]*?(?:```|$))/).map(p=>{
 if(p.startsWith('```')){const g=p.match(/^```([^\n]*)\n?([\s\S]*?)(?:```)?$/);return `<div class="code"><div class="ch"><span>${esc(g[1].trim()||'text')}</span><button class="copy">Copy</button></div><pre><code>${esc(g[2].replace(/\n$/,''))}</code></pre></div>`}
 const L=p.split('\n'),li=/^\s*([-*+]|\d+[.)])\s+/;let h='',i=0,m;
 while(i<L.length){const l=L[i];if(!l.trim()){i++;continue}
  if(m=l.match(/^(#{1,4})\s+(.*)/)){h+=`<h${m[1].length+1}>${inl(m[2])}</h${m[1].length+1}>`;i++}
  else if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)){h+='<hr>';i++}
  else if(l.includes('|')&&/^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(L[i+1]||'')&&L[i+1].includes('|')){const row=x=>x.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(c=>inl(c.trim().replace(/\\\|/g,'|'))),tr=(x,g)=>'<tr>'+x.map(c=>`<${g}>${c}</${g}>`).join('')+'</tr>';
   let b='';const head=tr(row(l),'th');for(i+=2;i<L.length&&L[i].includes('|');i++)b+=tr(row(L[i]),'td');h+=`<div class="tw"><table>${head}${b}</table></div>`}
  else if(li.test(l)){const t=/^\s*\d/.test(l)?'ol':'ul',it=[];while(i<L.length&&li.test(L[i]))it.push(inl(L[i++].replace(li,'')));h+=`<${t}>${it.map(x=>`<li>${x}</li>`).join('')}</${t}>`}
  else{const q=/^>/.test(l),pr=[];while(i<L.length&&L[i].trim()&&!/^#{1,4}\s/.test(L[i])&&!li.test(L[i])&&!(pr.length&&L[i].includes('|')&&/^[\s|:-]*-[\s|:-]*$/.test(L[i+1]||''))&&/^>/.test(L[i])===q)pr.push(inl(L[i++].replace(/^>\s?/,'')));if(!pr.length)pr.push(inl(L[i++]));h+=q?`<blockquote>${pr.join('<br>')}</blockquote>`:`<p>${pr.join('<br>')}</p>`}}
 return h}).join('')}
const tsum=t=>{const i=t.input||{};return i.command||i.file_path||i.pattern||i.path||i.url||i.query||i.description||''};
function renderMsg(m,mi){
 if(m.role==='user')return `<div class="m u"><div class="bub">${pics(m.images)}${(m.files||[]).map(f=>`<div class="fchip">${esc(f.name)}</div>`).join('')}${esc(m.text).replace(/\n/g,'<br>')}${mi===cur.messages.length-2&&'sid' in m&&!run[cur.id]?'<div class="acts"><button data-act="retry">Retry</button><button data-act="edit">Edit</button></div>':''}</div></div>`;
 let h='<div class="m a"><div class="body">';
 m.items.forEach((it,i)=>{if(it.type==='text')h+=`<div class="txt">${md(it.text)}</div>`;
  else if(it.type==='think')h+=`<details class="tool" data-m="${mi}" data-i="${i}" ${it.open?'open':''}><summary>${m.running&&i===m.items.length-1?'Thinking…':'Thought process'}</summary><pre class="think">${esc(it.text)}</pre></details>`;
  else{const st=it.result==null?(m.running?'run':''):it.err?'err':'ok';
   h+=`<details class="tool" data-m="${mi}" data-i="${i}" ${it.open?'open':''}><summary><i class="dot ${st}"></i><b>${esc(it.name)}</b><span>${esc(tsum(it))}</span></summary><pre>${esc(JSON.stringify(it.input,null,2))}</pre>${it.result!=null?`<pre class="res">${esc(String(it.result).slice(0,4000))}</pre>`:''}</details>`;if(it.input?.file_path&&!it.err&&it.result!=null)h+=`<button class="file" data-file="${esc(it.input.file_path)}">Open ${esc(bn(it.input.file_path))}</button>`}});
 for(const q of m.asks||[])h+=`<div class="ask ${descr(q).risk?'risk':''}">${descr(q).html}<button data-ans="1" data-rid="${esc(q.rid)}">Allow</button> <button data-ans="0" data-rid="${esc(q.rid)}">Deny</button></div>`;
 if(m.running)h+='<div class="work"><span class="spin">●</span> Working…</div>';
 if(m.note)h+=`<div class="note">${esc(m.note)}</div>`;
 if(m.err)h+=`<div class="errbox">${esc(m.err)}</div>`;
 return h+'</div></div>'}
const fmt=n=>n>=1e6?(n/1e6).toFixed(2)+'M':n>=1e3?(n/1e3).toFixed(1)+'k':String(Math.round(n||0));
const bn=p=>p.split(/[\\/]/).filter(Boolean).pop()||p,save=()=>api.chatsSet(chats);
const proj=c=>projects.find(p=>p.id===c.projectId),chip=f=>`<button class="chip" data-dir="${esc(f)}" title="${esc(f)}">${esc(bn(f))}</button>`;
const SHELL=n=>n==='Bash'||n==='PowerShell',DEL=/\b(rm|rmdir|rd|del|erase|unlink|shred|format|mkfs|Remove-Item|ri)\b|git\s+(reset\s+--hard|clean|push|checkout\s+--)|-delete|truncate/i,cut=(s,n=700)=>{s=String(s??'');return s.length>n?s.slice(0,n)+'…':s};
function descr({name,input:i={}}){const p=esc(i.file_path||i.path||i.notebook_path||''),risk=SHELL(name)&&DEL.test(i.command||'');
 const H=(t,body,tag)=>`<div class="ah"><b>${t}</b>${tag?`<em class="${risk?'bad':''}">${tag}</em>`:''}</div>${body}`;
 if(SHELL(name))return{risk,html:H('Run this command',`${i.description?`<p>${esc(i.description)}</p>`:''}<pre>${esc(cut(i.command))}</pre>`,risk?'May delete or overwrite data':'May change things on your PC')};
 if(name==='Write')return{html:H(`Create or overwrite <code>${p}</code>`,`<pre>${esc(cut(i.content,400))}</pre>`,'Changes a file')};
 if(name==='Edit'||name==='MultiEdit')return{html:H(`Edit <code>${p}</code>`,`<pre>${esc(cut(i.old_string??JSON.stringify(i.edits),300))}\n→\n${esc(cut(i.new_string??'',300))}</pre>`,'Changes a file')};
 if(name==='WebFetch')return{html:H('Fetch a web page',`<pre>${esc(i.url||'')}</pre>`)};
 return{html:H(`Use tool ${esc(name)}`,`<pre>${esc(cut(JSON.stringify(i,null,2)))}</pre>`)}}
const pics=a=>(a||[]).map(u=>`<img class="pic" src="${esc(u)}" alt="Attached image">`).join('');
function renderAll(){const p=proj(cur),F=p?p.folders:[];$('#title').textContent=cur.title;$('#proj').textContent=p?p.name+' / ':'';$('#mdl').textContent=(cfg.model||'Set model')+' ▾';
 $('#folders').innerHTML=F.slice(0,2).map(chip).join('')+(F.length>2?`<details class="more"><summary class="chip">+${F.length-2} more</summary><div>${F.slice(2).map(chip).join('')}</div></details>`:'');
 $('#msgs').innerHTML=cur.messages.length?cur.messages.map(renderMsg).join(''):`<div class="hero"><h1>What shall we make?</h1><p>${p?'Working in the project '+esc(p.name):'Add a project on the left to work with your own folders.'}</p></div>`;
 $('#send').textContent=run[cur.id]?'■':'↑';$('#msgs').scrollTop=1e9}
function upd(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const b=$('#msgs'),near=b.scrollHeight-b.scrollTop-b.clientHeight<120;
 b.lastElementChild.outerHTML=renderMsg(cur.messages.at(-1),cur.messages.length-1);if(near)b.scrollTop=b.scrollHeight})}
const item=c=>`<div class="ci ${c===cur?'on':''}" data-id="${c.id}">${c.id===renaming?`<input class="ren" value="${esc(c.title)}">`:`<span>${esc(c.title)}</span>`}<button data-menu="c:${c.id}" title="More">⋯</button></div>`;
function renderList(){const k=$('#find').value.trim().toLowerCase();if(k){$('#list').innerHTML=[...chats].sort((a,b)=>b.t-a.t).filter(c=>[c.title,...c.messages.flatMap(m=>m.role==='user'?[m.text]:m.items.filter(i=>i.type==='text').map(i=>i.text))].join('\n').toLowerCase().includes(k)).map(item).join('')||'<small>No chats match.</small>';return}const S=[...chats].sort((a,b)=>b.t-a.t),of=id=>S.filter(c=>c.projectId===id&&!c.pinned).map(item).join('');
 $('#list').innerHTML=(S.some(c=>c.pinned)?'<div class="sh">Pinned</div>'+S.filter(c=>c.pinned).map(item).join(''):'')+'<div class="sh">Projects<button data-newp title="New project">+</button></div>'+projects.map(p=>`<div class="ph"><button data-tog="${p.id}">${p.open?'▾':'▸'} ${esc(p.name)}</button><button data-add="${p.id}" title="New chat in project">+</button><button data-menu="p:${p.id}" title="More">⋯</button></div>${p.open?`<div class="kids">${of(p.id)}</div>`:''}`).join('')+'<div class="sh">Chats</div>'+S.filter(c=>!proj(c)&&!c.pinned).map(item).join('')}
function newChat(pid){if(redo){redo=null;imgs=[];atts=[];$('#thumbs').innerHTML='';$('#in').value=''}pid=typeof pid==='string'?pid:undefined;let c=cur&&!chats.includes(cur)&&cur.projectId===pid?cur:null;
 if(!c){c={id:crypto.randomUUID(),title:'New chat',sessionId:null,projectId:pid,messages:[],t:Date.now()}}
 c.workdir=projects.find(p=>p.id===pid)?.folders[0]||cfg.workdir;cur=c;renderAll();renderList()}
let edit,flds=[];
const drawF=()=>$('#pf').innerHTML=flds.map((f,i)=>`<div class="r"><span title="${esc(f)}">${esc(f)}</span><button data-rm="${i}">×</button></div>`).join('')||'<small>No folders yet.</small>';
function openProj(p){edit=p;flds=[...(p?.folders||[])];$('#pname').value=p?.name||'';$('#pdel').hidden=!p;$('#perr').textContent='';drawF();$('#pdlg').showModal()}
$('#padd').onclick=async()=>{const f=await api.pick();if(f&&!flds.includes(f)){flds.push(f);drawF()}};
$('#pf').onclick=e=>{const i=e.target.dataset.rm;if(i!=null){flds.splice(i,1);drawF()}};
function saveP(){api.projSet(projects);save();$('#pdlg').close();renderAll();renderList()}
$('#psave').onclick=()=>{if(!flds.length)return $('#perr').textContent='Add at least one folder.';const name=$('#pname').value.trim()||bn(flds[0]);
 if(edit){Object.assign(edit,{name,folders:flds});chats.filter(c=>c.projectId===edit.id&&!c.sessionId).forEach(c=>c.workdir=flds[0]);saveP()}else{const p={id:crypto.randomUUID(),name,folders:flds,open:true};projects.push(p);saveP();newChat(p.id)}};
$('#pdel').onclick=()=>{projects=projects.filter(p=>p!==edit);chats.forEach(c=>{if(c.projectId===edit.id)delete c.projectId});saveP()};
$('#pcancel').onclick=()=>$('#pdlg').close();
let imgs=[],redo=null;
const drawI=()=>$('#thumbs').innerHTML=imgs.map((u,i)=>`<button data-x="${i}" title="Remove image">${pics([u])} ×</button>`).join('')+atts.map((a,i)=>`<button data-xf="${i}" title="${esc(a.path)}">${esc(a.name)} ×</button>`).join('');
async function addImg(files){for(const f of [...files]){if(!/^image\/(png|jpeg|gif|webp)$/.test(f.type)){const p=api.pathOf(f);if(p&&!atts.some(a=>a.path===p))atts.push({name:f.name,path:p});continue}const b=await createImageBitmap(f),k=Math.min(1,1600/Math.max(b.width,b.height)),v=document.createElement('canvas');v.width=Math.round(b.width*k);v.height=Math.round(b.height*k);v.getContext('2d').drawImage(b,0,0,v.width,v.height);imgs.push(v.toDataURL(f.type==='image/jpeg'?'image/jpeg':'image/png'))}drawI()}
$('#att').onclick=()=>$('#img').click();$('#img').onchange=e=>{addImg(e.target.files).then(()=>e.target.value='')};
$('#thumbs').onclick=e=>{const q=e.target.closest('[data-xf]');if(q){atts.splice(q.dataset.xf,1);return drawI()};const b=e.target.closest('[data-x]');if(b){imgs.splice(b.dataset.x,1);drawI()}};
$('#in').onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();addImg(e.clipboardData.files)}};
document.ondragover=e=>e.preventDefault();document.ondrop=e=>{e.preventDefault();addImg(e.dataTransfer.files)};
function send(){const c=cur,t=$('#in').value.trim();if((!t&&!imgs.length&&!atts.length)||run[c.id])return;if(cfg.format==='openai'&&!cfg.apiKey&&!/localhost|127\.0/.test(cfg.baseUrl))return openDlg();
 if(!chats.includes(c))chats.push(c);if(redo===c.id){const old=c.messages.splice(-2)[0];c.sessionId=old.sid}redo=null;
 if(!c.messages.length){c.title=(t||'Image').slice(0,40);c.needsTitle=!!t}
 const images=imgs,files=atts;imgs=[];atts=[];drawI();
 c.messages.push({role:'user',text:t,images,files,sid:c.sessionId},{role:'assistant',items:[],running:true});run[c.id]={n:0};
 $('#in').value='';fit();c.t=Date.now();save();renderAll();renderList();api.send({id:c.id,prompt:(t||(images.length?'Look at the attached image.':'Look at the attached file.'))+(files.length?'\n\nAttached files (read them with your tools):\n'+files.map(f=>'- '+f.path).join('\n'):''),images,sessionId:c.sessionId,workdir:c.workdir,dirs:(proj(c)?.folders||[]).filter(f=>f!==c.workdir).concat(c.extraDirs||[])})}
api.onEv((id,ev)=>{const c=chats.find(x=>x.id===id),m=c?.messages.at(-1),st=run[id];if(!m||!st||ev.parent_tool_use_id)return;
 if(ev.type==='system'&&ev.subtype==='init')c.sessionId=ev.session_id;
 else if(ev.type==='control_request')(m.asks||(m.asks=[])).push({rid:ev.request_id,name:ev.request.tool_name,input:ev.request.input});
 else if(ev.type==='control_cancel_request')m.asks=(m.asks||[]).filter(q=>q.rid!==ev.request_id);
 else if(ev.type==='stream_event'){const e=ev.event;
  if(e.type==='content_block_start'&&e.content_block.type==='text'){m.items.push({type:'text',text:''});st.live=m.items.at(-1);st.n++}
  else if(e.type==='content_block_delta'&&e.delta.type==='text_delta'&&st.live)st.live.text+=e.delta.text;
  else if(e.type==='content_block_start'&&e.content_block.type==='thinking')st.th=null;
  else if(e.type==='content_block_delta'&&e.delta.type==='thinking_delta'&&e.delta.thinking){if(!st.th)m.items.push(st.th={type:'think',text:''});st.th.text+=e.delta.thinking}}
 else if(ev.type==='assistant'){
  for(const b of ev.message.content){
  if(b.type==='text'){if(st.n>0)st.n--;else m.items.push({type:'text',text:b.text})}
  else if(b.type==='tool_use')m.items.push({type:'tool',id:b.id,name:b.name,input:b.input,result:null})}}
 else if(ev.type==='user'&&Array.isArray(ev.message.content)){for(const b of ev.message.content)if(b.type==='tool_result'){const t=m.items.find(i=>i.id===b.tool_use_id);
  if(t){t.result=typeof b.content==='string'?b.content:(b.content||[]).map(x=>x.text||'').join('\n');t.err=!!b.is_error;if(!t.result)t.result='(no output)'}}}
 else if(ev.type==='result'){
  c.sessionId=ev.session_id||c.sessionId;const d=ev.permission_denials?.length;
  m.note=((ev.duration_ms||0)/1000).toFixed(1)+'s'+(ev.total_cost_usd?` · $${ev.total_cost_usd.toFixed(4)}`:'')+(d?` · ${d} tool call(s) blocked — change the permission mode`:'');
  if(ev.is_error&&!m.items.some(i=>i.type==='text'))m.err=ev.result||'Request failed'}
 if(c===cur)upd()});
api.onDone((id,code,err)=>{const c=chats.find(x=>x.id===id),m=c?.messages.at(-1),st=run[id];if(!c)return;delete run[id];m.running=false;delete m.asks;
 if(st?.stopped)m.note='Stopped';else if(code&&!m.err&&(err||!m.items.length)){m.err=err||'claude exited with code '+code;if(/ENOENT/.test(m.err))m.err+='\nThe bundled Claude Code is missing. Reinstall Voopie AI.'}
 c.t=Date.now();save();if(c===cur)renderAll();renderList();
 if(c.needsTitle&&!code&&!m.err){delete c.needsTitle;api.title(c.messages[0].text).then(r=>{const n=r.ok&&r.out.split('\n')[0].replace(/^["'# *]+|["'*.]+$/g,'').slice(0,60);if(n){c.title=n;save();renderList();if(c===cur)$('#title').textContent=n}})}});
const fit=()=>{const t=$('#in');t.style.height='auto';t.style.height=Math.min(t.scrollHeight,200)+'px'};
$('#in').oninput=fit;$('#in').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}};
$('#send').onclick=()=>{if(run[cur.id]){run[cur.id].stopped=true;api.stop(cur.id)}else send()};
$('#new').onclick=()=>newChat();$('#mdl').onclick=()=>openDlg();$('#find').oninput=renderList;
const drop=()=>{if(redo){redo=null;imgs=[];atts=[];drawI();$('#in').value='';fit()}};
$('#in').addEventListener('keydown',e=>{if(e.key==='Escape')drop()});
const mdOf=c=>'# '+c.title+'\n\n'+c.messages.map(m=>m.role==='user'?'## You\n\n'+(m.images?.length?`[${m.images.length} image(s)]\n\n`:'')+m.text:'## Voopie\n\n'+m.items.map(i=>i.type==='text'?i.text:i.type==='tool'?'> Tool: '+i.name:'').filter(Boolean).join('\n\n')+(m.err?'\n\nError: '+m.err:'')).join('\n\n')+'\n';
$('#export').onclick=()=>api.exportChat(cur.title,mdOf(cur));
const menu=$('#menu');let armed='';
let anchor;
function placeMenu(){const r=anchor.getBoundingClientRect();menu.hidden=false;menu.style.top=Math.max(4,Math.min(r.bottom,innerHeight-menu.offsetHeight-8))+'px';menu.style.left=Math.max(4,Math.min(r.left,innerWidth-menu.offsetWidth-8))+'px'}
function showMenu(b,id){anchor=b;const[k,i]=[id[0],id.slice(2)],o=[];
 if(k==='c'){const c=chats.find(x=>x.id===i);o.push([c.pinned?'Unpin':'Pin','pin',i],['Rename','ren',i],['Move to project  ›','mvm',i],['Open folder','open',i],['Change folder…','chdir',i],['Add folder…','adddir',i],[armed===i?'Click again to delete':'Delete chat','del',i])}
 else o.push(['New chat','new',i],['Edit project','edit',i],['Export all chats','expall',i]);
 menu.innerHTML=o.map(([t,a,x])=>`<button data-a="${a}" data-x="${x}">${esc(t)}</button>`).join('');placeMenu()}
function projSub(c,q=''){const L=projects.filter(p=>p.name.toLowerCase().includes(q.toLowerCase()));
 menu.innerHTML=`<input id="mq" placeholder="Search or create a project" value="${esc(q)}"><button data-a="newproj" data-x="${c.id}">+ New project${q?' “'+esc(q)+'”':''}</button><div class="plist">${L.map(p=>`<button data-a="mv:${p.id}" data-x="${c.id}">${p.id===c.projectId?'✓ ':''}${esc(p.name)}</button>`).join('')||`<small>${projects.length?'No match':'No projects yet'}</small>`}</div>${c.projectId?`<button data-a="mv:" data-x="${c.id}">Remove from project</button>`:''}`;const m=$('#mq');m.focus();m.setSelectionRange(q.length,q.length);placeMenu()}
menu.oninput=e=>{if(e.target.id==='mq')projSub(chats.find(c=>c.id===menu.querySelector('[data-x]').dataset.x),e.target.value)};
function moveTo(c,pid){const P=projects.find(p=>p.id===pid),w=P?.folders[0]||(pid?c.workdir:c.workdir);c.projectId=pid||undefined;if(P&&!P.open){P.open=true}api.projSet(projects);if(P?.folders[0]&&P.folders[0]!==c.workdir){c.workdir=P.folders[0];c.sessionId=null}}
menu.onclick=async e=>{e.stopPropagation();const b=e.target.closest('button'),a=b?.dataset.a;if(!a)return;const x=b.dataset.x,c=chats.find(y=>y.id===x),P=projects.find(y=>y.id===x);
 if(a==='mvm')return projSub(c);
 if(a==='del'&&armed!==x){armed=x;return showMenu(anchor,'c:'+x)}armed='';
 const q=$('#mq')?.value.trim();menu.hidden=true;
 if(a==='pin'){c.pinned=!c.pinned;save()}
 else if(a==='ren'){renaming=x;renderList();const r=$('#list .ren');r?.focus();r?.select();return}
 else if(a==='open')api.openDir(c.workdir);
 else if(a==='chdir'||a==='adddir'){const f=await api.pick();if(!f)return;if(a==='adddir')c.extraDirs=[...new Set([...(c.extraDirs||[]),f])];else{c.workdir=f;c.sessionId=null}save()}
 else if(a==='newproj'){const np={id:crypto.randomUUID(),name:q||'New project',folders:[],open:true};projects.push(np);moveTo(c,np.id);save()}
 else if(a.startsWith('mv:')){moveTo(c,a.slice(3));save()}
 else if(a==='del'){if(run[x])api.stop(x);chats=chats.filter(y=>y!==c);save();if(cur===c)return newChat()}
 else if(a==='new'){P.open=true;api.projSet(projects);return newChat(x)}
 else if(a==='edit')return openProj(P);
 else if(a==='expall'){const L=[...chats].filter(y=>y.projectId===x&&y.messages.length).sort((p,q)=>p.t-q.t);await api.exportChat(P.name,'# '+P.name+'\n\n'+(L.map(mdOf).join('\n---\n\n')||'No chats yet.\n'))}
 renderAll();renderList()};
const endRen=ok=>{const i=$('#list .ren');if(!i||!renaming)return;const c=chats.find(x=>x.id===renaming);renaming='';if(ok&&i.value.trim()&&c){c.title=i.value.trim();c.needsTitle=false;save()}renderList();if(c===cur)renderAll()};
$('#list').addEventListener('keydown',e=>{if(e.target.classList.contains('ren')){if(e.key==='Enter')endRen(true);if(e.key==='Escape')endRen(false)}});
$('#list').addEventListener('focusout',e=>{if(e.target.classList.contains('ren'))endRen(true)});
document.addEventListener('click',e=>{if(!e.target.closest('#menu,[data-menu]')){menu.hidden=true;armed=''}});
$('#list').onclick=e=>{if(e.target.closest('.ren'))return;if(e.target.dataset.menu){e.stopPropagation();return showMenu(e.target,e.target.dataset.menu)}const b=e.target.closest('button'),d=b?.dataset||{},P=id=>projects.find(p=>p.id===id);
 if(d.del){chats=chats.filter(c=>c.id!==d.del);save();if(cur.id===d.del)newChat();else renderList();return}
 if('newp' in d)return openProj();if(d.edit)return openProj(P(d.edit));if(d.add){P(d.add).open=true;api.projSet(projects);return newChat(d.add)}
 if(d.tog){P(d.tog).open=!P(d.tog).open;api.projSet(projects);return renderList()}
 const ci=e.target.closest('.ci');if(ci){drop();cur=chats.find(c=>c.id===ci.dataset.id);renderAll();renderList()}};
$('#folders').onclick=e=>{const d=e.target.dataset.dir;if(d)api.openDir(d)};
const mark=()=>{const on=cfg.permission==='bypassPermissions';$('#warn').hidden=!on;$('#comp').classList.toggle('danger',on);$('#perm').value=cfg.permission};
const setP=v=>{cfg.permission=v;api.cfgSet(cfg);mark()};
$('#perm').onchange=e=>{if(e.target.value==='bypassPermissions'){mark();$('#fdlg').showModal()}else setP(e.target.value)};
$('#fno').onclick=()=>$('#fdlg').close();$('#fyes').onclick=()=>{$('#fdlg').close();setP('bypassPermissions')};
$('#export').onclick=async()=>{const x=await api.exportChat(cur.title,'# '+cur.title+'\n\n'+cur.messages.map(m=>m.role==='user'?'## You\n\n'+(m.images?.length?`[${m.images.length} image(s)]\n\n`:'')+m.text:'## Voopie\n\n'+m.items.map(i=>i.type==='text'?i.text:i.type==='tool'?`> Tool: ${i.name} ${String(tsum(i)).replace(/\n/g,' ')}`:'').filter(Boolean).join('\n\n')+(m.err?'\n\nError: '+m.err:'')).join('\n\n')+'\n');$('#export').textContent=x?'Export failed':'Export'};
let open={};const view=o=>{$('#viewer').hidden=!o};
$('#msgs').onclick=async e=>{const b=e.target.closest('.copy');if(b){navigator.clipboard.writeText(b.closest('.code').querySelector('code').textContent);b.textContent='Copied';return}
 const{ans,rid}=e.target.dataset;if(ans!=null){const m=cur.messages.at(-1);api.answer(cur.id,rid,ans==='1');m.asks=m.asks.filter(q=>q.rid!==rid);upd();return}
 const act=e.target.dataset.act;if(act){const u=cur.messages.at(-2);redo=cur.id;$('#in').value=u.text;imgs=[...(u.images||[])];atts=[...(u.files||[])];drawI();fit();if(act==='retry')send();else $('#in').focus();return}
 const f=e.target.dataset.file;if(!f)return;const r=await api.read(f,cur.workdir);open=r;view(true);$('#vname').textContent=bn(r.path||f);$('#vname').title=r.path||f;$('#vtext').value=r.error||r.text;$('#vtext').readOnly=!!r.error;$('#vsave').disabled=!!r.error;$('#vsave').textContent='Save'};
$('#vtext').oninput=()=>$('#vsave').textContent='Save';
$('#vsave').onclick=async()=>{const x=await api.write(open.path,$('#vtext').value);$('#vsave').textContent=x?'Save failed':'Saved'};
$('#vshow').onclick=()=>open.path&&api.reveal(open.path);$('#vclose').onclick=()=>view(false);
$('#msgs').addEventListener('toggle',e=>{const d=e.target.dataset;if(d?.m!=null){const it=cur.messages[d.m]?.items[d.i];if(it)it.open=e.target.open}},true);
const PRE={anthropic:['anthropic','https://api.anthropic.com'],nvidia:['openai','https://integrate.api.nvidia.com/v1'],google:['openai','https://generativelanguage.googleapis.com/v1beta/openai/'],openrouter:['openai','https://openrouter.ai/api/v1'],groq:['openai','https://api.groq.com/openai/v1']};
$('#prov').onchange=e=>{const p=PRE[e.target.value];if(p){$('#fmt').value=p[0];$('#url').value=p[1]}};
function openDlg(){$('#prov').value=Object.keys(PRE).find(k=>PRE[k][1]===cfg.baseUrl)||'custom';$('#fmt').value=cfg.format;$('#key').value=cfg.apiKey;$('#auth').value=cfg.authMode;$('#url').value=cfg.baseUrl;$('#model').value=cfg.model;$('#wd').value=cfg.workdir;$('#tres').textContent='';$('#dlg').showModal()}
const grab=()=>Object.assign(cfg,{format:$('#fmt').value,apiKey:$('#key').value.trim(),authMode:$('#auth').value,baseUrl:$('#url').value.trim(),model:$('#model').value.trim(),workdir:$('#wd').value.trim()});
$('#gear').onclick=openDlg;$('#cancel').onclick=()=>$('#dlg').close();
$('#browse').onclick=async()=>{const p=await api.pick();if(p)$('#wd').value=p};
$('#save').onclick=async()=>{grab();await api.cfgSet(cfg);if(!cur.messages.length&&!proj(cur))cur.workdir=cfg.workdir;$('#dlg').close()};
$('#test').onclick=async()=>{grab();await api.cfgSet(cfg);$('#tres').textContent='Testing…';const r=await api.test();$('#tres').textContent=(r.ok?'Connected\n':'Failed\n')+r.out};
(async()=>{cfg=await api.cfgGet();projects=await api.projGet();chats=(await api.chatsGet()).filter(c=>c.messages.length);chats.forEach(c=>c.messages.forEach(m=>{m.running=false;delete m.asks}));
 mark();if(chats.length){cur=[...chats].sort((a,b)=>b.t-a.t)[0];renderAll();renderList()}else newChat()})();
