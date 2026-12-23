let skillData=[];
const commands=()=>skillData.flatMap(s=>s.commands);
function drawSkills(){$('#slist').innerHTML=skillData.map(s=>`<div class="sk"><div class="r"><span><b>${esc(s.name)}</b>${s.plugin?' (plugin)':''}</span><button data-del="${esc(s.name)}">Remove</button></div>${s.error?`<small class="bad">${esc(s.error)}</small>`:''}${s.commands.map(c=>`<button class="cmd" data-cmd="${esc(c.cmd)}" title="${esc(c.description)}">${esc(c.cmd)}</button>`).join('')}</div>`).join('')||'<small>No skills yet.</small>'}
async function refreshSkills(){const r=await api.skillList();if(r.ok){skillData=r.skills;drawSkills()}else $('#smsg').textContent=r.error}
async function addSkill(button,job){button.disabled=true;$('#smsg').textContent='Working…';const r=await job();button.disabled=false;
 if(!r.ok){$('#smsg').textContent=r.error;return false}
 const c=r.skills.flatMap(s=>s.commands.map(x=>x.cmd));
 $('#smsg').textContent=`Added: ${r.skills.map(s=>s.name).join(', ')}\n${c.length?'Commands: '+c.join('  '):'No slash command. Claude uses it automatically.'}`;
 await refreshSkills();return true}
$('#skills').onclick=()=>{$('#smsg').textContent='';$('#sdlg').showModal();refreshSkills()};
$('#sclose').onclick=()=>$('#sdlg').close();
$('#sfolder').onclick=()=>api.skillOpen();
let step='',stepAt=0;
// Links that failed stay in the box, so they can be fixed or retried.
$('#sadd').onclick=async e=>{const b=e.target;b.disabled=true;$('#smsg').textContent='Starting…';
 stepAt=Date.now();step='Starting…';const tick=setInterval(()=>$('#smsg').textContent=`${step}\n(last update ${Math.round((Date.now()-stepAt)/1000)}s ago)`,1000);
 const r=await api.skillInstall($('#surl').value);clearInterval(tick);b.disabled=false;
 if(!r.ok){$('#smsg').textContent=r.error;return}
 const total=r.report.reduce((n,x)=>n+x.added.length,0);
 $('#smsg').textContent=[`Added ${total} skill(s).`,...r.report.map(x=>`${x.repo}: ${[x.have&&'already downloaded, skipped',x.added.length&&x.added.length+' added',x.skipped.length&&x.skipped.length+' skipped, name already taken ('+x.skipped.join(', ')+')',x.error,x.added.length&&x.warn?.length&&'note: has '+x.warn.join(', ')].filter(Boolean).join('; ')||'nothing added'}`)].join('\n');
 $('#surl').value=r.report.filter(x=>x.error).map(x=>x.repo).join('\n');await refreshSkills()};
api.onSkillProgress(m=>{step=m;$('#smsg').textContent=m});
$('#smake').onclick=async e=>{if(await addSkill(e.target,()=>api.skillCreate({name:$('#sname').value,description:$('#sdesc').value,body:$('#sbody').value})))['#sname','#sdesc','#sbody'].forEach(i=>$(i).value='')};
$('#sload').onclick=()=>$('#sfile').click();
$('#sfile').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('#sbody').value=await f.text();if(!$('#sname').value&&!/^skill\.md$/i.test(f.name))$('#sname').value=f.name.replace(/\.md$/i,'');e.target.value=''};
const useCommand=c=>{$('#in').value=c+' ';$('#slash').hidden=true;$('#in').focus()};
$('#slist').onclick=async e=>{const{cmd,del}=e.target.dataset;
 if(cmd){$('#sdlg').close();useCommand(cmd)}
 if(del){if(!e.target.dataset.sure){e.target.dataset.sure=1;e.target.textContent='Click again to remove';return}const r=await api.skillRemove(del);$('#smsg').textContent=r.ok?'Removed: '+del:r.error;refreshSkills()}};
$('#in').addEventListener('input',()=>{const v=$('#in').value,m=/^\/\S*$/.test(v)?commands().filter(c=>c.cmd.includes(v.slice(1))):[];
 $('#slash').hidden=!m.length;$('#slash').innerHTML=m.map(c=>`<button data-cmd="${esc(c.cmd)}"><b>${esc(c.cmd)}</b> <span>${esc(c.description)}</span></button>`).join('')});
$('#in').addEventListener('keydown',e=>{if($('#slash').hidden)return;if(e.key==='Tab'){e.preventDefault();useCommand($('#slash button').dataset.cmd)}else if(e.key==='Escape'||e.key==='Enter')$('#slash').hidden=true});
$('#slash').onclick=e=>{const b=e.target.closest('button');if(b)useCommand(b.dataset.cmd)};
refreshSkills();
