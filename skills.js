const fs=require('fs'),path=require('path'),os=require('os'),{spawn}=require('child_process');
const META='.voopie.json',SKIP=new Set(['.git','node_modules']);
const read=f=>{try{return fs.readFileSync(f,'utf8')}catch{return ''}};
const json=f=>{try{return JSON.parse(read(f))}catch{return {}}};
const has=(...p)=>fs.existsSync(path.join(...p));
const slug=s=>{const n=String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,64);if(!n||n==='synced'||n.startsWith('anthropic-skills'))throw new Error('Choose another name (letters, numbers and hyphens).');return n};
const front=t=>t.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/)?.[1]||'';
function field(t,key){const L=front(t).split(/\r?\n/),i=L.findIndex(l=>l.startsWith(key+':'));if(i<0)return '';
 let v=L[i].slice(key.length+1).trim();if(/^[>|]?[+-]?$/.test(v)){const b=[];for(let j=i+1;j<L.length&&/^(\s|$)/.test(L[j]);j++)b.push(L[j].trim());v=b.join(' ').trim()}
 return v.replace(/^["']|["']$/g,'')}
const ls=d=>{try{return fs.readdirSync(d,{withFileTypes:true})}catch{return []}};

// Turns pasted text (one or many GitHub links, or owner/repo) into unique owner/repo names.
// Only these characters are allowed, because the name goes into a shell command.
function parse(text){const good=new Map(),bad=[];
 for(const t of String(text).split(/[\s,"']+/).filter(Boolean)){
  const m=t.match(/^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?(\w[\w-]*)\/([\w.-]+?)(?:\.git)?(?:[\/?#].*)?$/i);
  if(m&&!/^[-.]/.test(m[2]))good.set((m[1]+'/'+m[2]).toLowerCase(),m[1]+'/'+m[2]);else bad.push(t)}
 return{repos:[...good.values()],bad}}

const span=s=>s<60?`${Math.round(s)}s`:`${Math.floor(s/60)}m ${Math.round(s%60)}s`;
// Runs git without a shell, with no time limit, and passes on each line it prints as it works.
function git(args,show){return new Promise((res,rej)=>{
 const p=spawn('git',['-c','core.longpaths=true',...args],{env:{...process.env,GIT_TERMINAL_PROMPT:'0'},windowsHide:true,stdio:['ignore','ignore','pipe']});
 let tail=[],rest='',phase='',from=0,sent=0;p.stderr.setEncoding('utf8');
 p.stderr.on('data',d=>{const lines=(rest+d).split(/[\r\n]+/);rest=lines.pop();
  for(const l of lines.filter(Boolean)){tail=[...tail,l].slice(-3);
   const m=l.match(/^(?:remote: )?([A-Za-z ]+):\s+(\d+)%/),now=Date.now();let eta='';
   if(m){if(m[1]!==phase){phase=m[1];from=now;sent=0}const pc=+m[2],t=(now-from)/1000;
    if(pc>0&&pc<100&&t>=3)eta=`\nAbout ${span(t*(100-pc)/pc)} left for this step`}
   if(now-sent>500||/done\.$/.test(l)){sent=now;show(l+eta)}}});
 p.on('error',e=>rej(e.code==='ENOENT'?new Error('Git was not found. Install it from git-scm.com, then restart Voopie AI.'):e));
 p.on('close',code=>code===0?res():rej(new Error([...tail,rest].join(' ').trim().slice(0,300)||'Git stopped unexpectedly.')))})}

// Downloads the whole repository (latest version of every file) and keeps it, so the next install needs no download.
async function fetchSkills(repo,cache,progress,at){
 const dir=path.join(cache,repo.toLowerCase().replace('/','__')),done=path.join(dir,'.git','voopie-full');
 if(fs.existsSync(done))progress(`Using saved download ${at}`);
 else{const start=Date.now(),show=l=>progress(`Downloading ${at}\n${l}\nRunning for ${span((Date.now()-start)/1000)}`);
  show('Connecting to GitHub…');fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(cache,{recursive:true});
  await git(['clone','--depth','1','--progress',`https://github.com/${repo}.git`,dir],show);fs.writeFileSync(done,'')}
 const all=[],walk=d=>{for(const e of ls(d)){const f=path.join(d,e.name);if(e.isDirectory()){if(!SKIP.has(e.name))walk(f)}else if(e.name==='SKILL.md'&&e.isFile())all.push(f)}};walk(dir);
 // Some repositories repeat a skill for several tools. Keep the copy closest to the top.
 const byName=new Map();
 for(const f of all.sort((a,b)=>a.split(path.sep).length-b.split(path.sep).length||a.localeCompare(b))){
  const t=read(f),name=field(t,'name');if(name&&field(t,'description')&&!byName.has(name))byName.set(name,{dir:path.dirname(f),folder:name,type:'skill'})}
 if(!byName.size)throw new Error('No SKILL.md in this repository, so there is no skill to add.');
 return[...byName.values()]}

function risks({dir,type}){const r=[];
 if(type==='plugin'){const p=json(path.join(dir,'.claude-plugin','plugin.json'));
  if(has(dir,'hooks')||p.hooks)r.push('hooks that run commands automatically');
  if(has(dir,'.mcp.json')||p.mcpServers)r.push('MCP servers');
  if(has(dir,'bin')||has(dir,'.lsp.json')||has(dir,'monitors'))r.push('background programs')}
 const walk=d=>{for(const e of ls(d)){const f=path.join(d,e.name);if(e.isDirectory()&&!SKIP.has(e.name))walk(f);else if(e.name.endsWith('.md')){const t=read(f);
  if(/^(allowed-tools|hooks):/m.test(front(t))||/!`|^```!/m.test(t))r.push('instructions that can run tools without asking you')}}};walk(dir);
 return [...new Set(r)]}

module.exports=({root,cache=path.join(os.homedir(),'.voopie-ai','downloads'),claudeDir=process.env.CLAUDE_CONFIG_DIR||path.join(os.homedir(),'.claude')})=>{
 const links=path.join(claudeDir,'skills');
 const lstat=p=>{try{return fs.lstatSync(p)}catch{return null}};
 const ours=l=>lstat(l)?.isSymbolicLink()&&path.resolve(path.dirname(l),fs.readlinkSync(l).replace(/^\\\\\?\\/,'')).startsWith(path.resolve(root)+path.sep);
 const free=name=>{if(has(root,name))throw new Error(`"${name}" is already installed. Remove it first.`);const l=path.join(links,name);if(lstat(l)&&!ours(l))throw new Error(`Claude Code already has its own skill called "${name}".`)};
 // Claude Code reads skills from ~/.claude/skills, so link each one there.
 function link(name){const l=path.join(links,name),target=path.join(root,name);fs.mkdirSync(links,{recursive:true});
  if(lstat(l)){if(!ours(l))return;fs.unlinkSync(l)}fs.symlinkSync(target,l,'junction')}
 const names=()=>ls(root).filter(d=>d.isDirectory()&&!d.name.startsWith('.')).map(d=>d.name);
 function info(name){const dir=path.join(root,name),plugin=has(dir,'.claude-plugin','plugin.json');
  if(!plugin&&!has(dir,'SKILL.md'))return null;const commands=[];
  const add=(cmd,f)=>{const t=read(f);if(field(t,'user-invocable')!=='false')commands.push({cmd,description:field(t,'description')})};
  if(plugin){const p=json(path.join(dir,'.claude-plugin','plugin.json')).name||name;
   if(has(dir,'SKILL.md'))add('/'+p+':'+p,path.join(dir,'SKILL.md'));
   for(const d of ls(path.join(dir,'skills')))if(has(dir,'skills',d.name,'SKILL.md'))add('/'+p+':'+d.name,path.join(dir,'skills',d.name,'SKILL.md'));
   for(const f of ls(path.join(dir,'commands')))if(f.name.endsWith('.md'))add('/'+p+':'+f.name.slice(0,-3),path.join(dir,'commands',f.name))}
  else add('/'+name,path.join(dir,'SKILL.md'));
  return{name,dir,plugin,commands,source:json(path.join(dir,META)).source||''}}
 const list=()=>{fs.mkdirSync(root,{recursive:true});const out=names().map(info).filter(Boolean);
  for(const s of out)if(!s.plugin)try{link(s.name)}catch(e){s.error='Not linked to Claude Code: '+e.message}
  return out};
 // Remembers finished links, so they are not downloaded again.
 const log=()=>path.join(root,'.downloads.json');
 function downloaded(repo){const e=json(log())[repo.toLowerCase()];
  if(e)return e.done&&e.names.every(n=>has(root,n));
  // Skills installed before this record existed only carry their source link.
  return names().some(n=>String(json(path.join(root,n,META)).source).toLowerCase()===('https://github.com/'+repo).toLowerCase())}
 function record(repo,done,added){const all=json(log());all[repo.toLowerCase()]={done,names:added};fs.writeFileSync(log(),JSON.stringify(all,null,1))}
 // One link at a time: download it (or use the saved copy), install it, then start the next.
 async function install(text,progress=()=>{}){const{repos,bad}=parse(text);
  if(!repos.length)throw new Error('Paste GitHub links such as https://github.com/owner/repo');
  const report=bad.map(repo=>({repo,added:[],skipped:[],error:'Not a GitHub repository link.'}));
  for(const[n,repo]of repos.entries()){const at=`${n+1} of ${repos.length}: ${repo}`,r={repo,added:[],skipped:[]};report.push(r);
   if(downloaded(repo)){r.have=true;progress(`Already downloaded, skipping ${at}`);continue}
   try{const items=await fetchSkills(repo,cache,progress,at);
    if(!items.length)throw new Error('No SKILL.md skills were found in this repository.');
    r.warn=[...new Set(items.flatMap(risks))];
    fs.mkdirSync(root,{recursive:true});record(repo,false,[]);
    for(const i of items)try{progress(`Installing ${at} (${i.folder})`);const name=slug(i.folder),to=path.join(root,name);
      try{free(name)}catch{r.skipped.push(name);continue}
      await fs.promises.cp(i.dir,to,{recursive:true,filter:f=>!SKIP.has(path.basename(f))&&!fs.lstatSync(f).isSymbolicLink()});
      fs.writeFileSync(path.join(to,META),JSON.stringify({source:'https://github.com/'+repo}));link(name);r.added.push(name)}
     catch(e){r.error=`${i.folder}: ${e.message}`}
    if(!r.error&&r.added.length)record(repo,true,r.added)}
   catch(e){r.error=e.message}}
  return report}
 function create({name,description,body}){const n=slug(name);free(n);let t=String(body||'').trim();
  if(!t)throw new Error('Write the skill instructions first.');
  const d=String(description||'').trim().replace(/\s+/g,' ');
  if(!front(t)){if(!d)throw new Error('Add a description so Claude knows when to use it.');t=`---\ndescription: ${JSON.stringify(d)}\n---\n\n${t}`}
  fs.mkdirSync(path.join(root,n),{recursive:true});fs.writeFileSync(path.join(root,n,'SKILL.md'),t+'\n');link(n);return[info(n)]}
 async function remove(name,trash){if(!names().includes(name))return;const l=path.join(links,name);if(ours(l))fs.unlinkSync(l);await trash(path.join(root,name))}
 const pluginDirs=()=>list().filter(s=>s.plugin).map(s=>s.dir);
 return{list,install,create,remove,pluginDirs,root}};
