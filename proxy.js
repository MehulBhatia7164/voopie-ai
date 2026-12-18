const http=require('http'),crypto=require('crypto'),fs=require('fs');
let srv,port,cfg;const token=crypto.randomBytes(24).toString('hex'),extra=new Map();
const txt=c=>typeof c==='string'?c:(c||[]).map(b=>b.text||'').join('\n');
function clean(s){if(Array.isArray(s))return s.map(clean);if(!s||typeof s!=='object')return s;const o={};
 for(const[k,v]of Object.entries(s)){if(['$schema','additionalProperties','propertyNames','exclusiveMinimum','exclusiveMaximum','default'].includes(k))continue;if(k==='format'&&typeof v==='string')continue;
  o[k]=k==='properties'?Object.fromEntries(Object.entries(v).map(([n,x])=>[n,clean(x)])):clean(v)}return o}
function toOpenAI(a){const m=[];if(a.system)m.push({role:'system',content:txt(a.system)});
 for(const x of a.messages){if(typeof x.content==='string'){m.push({role:x.role,content:x.content});continue}
  const parts=[],calls=[];
  for(const b of x.content){if(b.type==='text')parts.push({type:'text',text:b.text});
   else if(b.type==='image')parts.push({type:'image_url',image_url:{url:`data:${b.source.media_type};base64,${b.source.data}`}});
   else if(b.type==='tool_use')calls.push({id:b.id,type:'function',function:{name:b.name,arguments:JSON.stringify(b.input)},...(extra.has(b.id)?{extra_content:extra.get(b.id)}:{})});
   else if(b.type==='tool_result')m.push({role:'tool',tool_call_id:b.tool_use_id,content:txt(b.content)||'(no output)'})}
  if(x.role==='assistant')m.push({role:'assistant',content:parts.map(p=>p.text).join('')||null,...(calls.length?{tool_calls:calls}:{})});
  else if(parts.length)m.push({role:'user',content:parts.every(p=>p.type==='text')?txt(parts):parts})}
 const tools=(a.tools||[]).filter(t=>t.input_schema).map(t=>({type:'function',function:{name:t.name,description:t.description,parameters:clean(t.input_schema)}}));
 return{model:cfg.model,messages:m,...(a.max_tokens?{max_tokens:a.max_tokens}:{}),...(tools.length?{tools}:{})}}
async function handle(req,res){const send=(s,o)=>{res.writeHead(s,{'content-type':'application/json'});res.end(JSON.stringify(o))};
 const fail=(s,message)=>send(s,{type:'error',error:{type:'api_error',message}});
 if((req.headers.authorization||'')!=='Bearer '+token)return fail(401,'Unauthorized');
 let body='';for await(const d of req)body+=d;
 try{if(req.url.includes('count_tokens'))return send(200,{input_tokens:Math.ceil(body.length/4)});
  if(!req.url.startsWith('/v1/messages'))return fail(404,'Not found');
  await relay(JSON.parse(body),res,send,fail);
 }catch(e){if(res.destroyed)return;if(!res.headersSent)return fail(500,e.message);res.end(`event: error\ndata: ${JSON.stringify({type:'error',error:{type:'api_error',message:e.message}})}\n\n`)}}
async function relay(a,res,send,fail){
 const ac=new AbortController();res.on('close',()=>ac.abort());
 const url=cfg.baseUrl.replace(/\/+$/,'').replace(/\/chat\/completions$/,'')+'/chat/completions';
 const req=toOpenAI(a);let extras=true;
 const call=()=>fetch(url,{method:'POST',signal:ac.signal,headers:{'content-type':'application/json',...(cfg.apiKey?{authorization:'Bearer '+cfg.apiKey}:{})},body:JSON.stringify({...req,stream:true,...(extras?{stream_options:{include_usage:true}}:{max_tokens:undefined})})});
 const msg={id:'msg_'+crypto.randomUUID(),type:'message',role:'assistant',model:cfg.model,content:[],stop_reason:null,stop_sequence:null,usage:{input_tokens:0,output_tokens:0}};
 const ev=(type,d)=>{if(a.stream)res.write(`event: ${type}\ndata: ${JSON.stringify({type,...d})}\n\n`)};
 let open=null,full='';
 const close=()=>{if(!open)return;const index=msg.content.length-1;if(open.type==='thinking')ev('content_block_delta',{index,delta:{type:'signature_delta',signature:'proxy'}});ev('content_block_stop',{index});open=null};
 const add=(type,t)=>{if(open?.type!==type){close();open=type==='text'?{type,text:''}:{type,thinking:'',signature:'proxy'};msg.content.push(open);ev('content_block_start',{index:msg.content.length-1,content_block:type==='text'?{type,text:''}:{type,thinking:'',signature:''}})}
  const k=type==='text'?'text':'thinking';open[k]+=t;ev('content_block_delta',{index:msg.content.length-1,delta:{type:k+'_delta',[k]:t}})};
 let calls=[],finish;
 for(let round=0;round<50;round++){
  let r=await call();
  if((r.status===400||r.status===422)&&extras){extras=false;r=await call()}
  if(!r.ok){const m='Provider error '+r.status+': '+(await r.text()).slice(0,500);if(round)throw new Error(m);return fail(r.status,m)}
  if(a.stream&&!res.headersSent){res.writeHead(200,{'content-type':'text/event-stream'});ev('message_start',{message:msg})}
  let part='';finish=null;calls=[];
  const take=j=>{if(j.error)throw new Error(j.error.message||'Provider stream error');
   if(j.usage){msg.usage.input_tokens=j.usage.prompt_tokens||0;msg.usage.output_tokens+=j.usage.completion_tokens||0}
   const c=j.choices?.[0];if(!c)return;const d=c.delta||c.message||{},think=d.reasoning_content||d.reasoning;
   if(typeof think==='string'&&think)add('thinking',think);
   if(d.content){part+=d.content;add('text',d.content)}
   (d.tool_calls||[]).forEach((t,n)=>{let k=t.index??(t.id?calls.findIndex(x=>x.id===t.id):calls.length-1);if(k<0)k=calls.length+n;
    const x=calls[k]||(calls[k]={name:'',args:''});if(t.id)x.id=t.id;if(t.function?.name)x.name=t.function.name;x.args+=t.function?.arguments||'';if(t.extra_content)x.extra=t.extra_content});
   if(c.finish_reason)finish=c.finish_reason};
  if((r.headers.get('content-type')||'').includes('json'))take(await r.json());
  else{let buf='';const dec=new TextDecoder(),line=l=>{if(!l.startsWith('data:'))return;const d=l.slice(5).trim();if(d&&d!=='[DONE]')take(JSON.parse(d))};
   for await(const chunk of r.body){buf+=dec.decode(chunk,{stream:true});const L=buf.split('\n');buf=L.pop();L.forEach(l=>line(l.trim()))}
   line(buf.trim())}
  full+=part;
  if(finish!=='length'||!part||calls.length)break;
  req.messages=[...toOpenAI(a).messages,{role:'assistant',content:full},{role:'user',content:'Your reply was cut off by the output limit. Continue exactly where it stopped, with no preamble and no repetition.'}];
 }
 close();
 let tools=0;
 for(const c of calls.filter(Boolean)){let input;try{input=JSON.parse(c.args||'{}')}catch{continue}
  const id=c.id||'call_'+crypto.randomUUID(),index=msg.content.length;if(c.extra){extra.set(id,c.extra);if(cfg.extraFile)try{fs.writeFileSync(cfg.extraFile+'.tmp',JSON.stringify([...extra]));fs.renameSync(cfg.extraFile+'.tmp',cfg.extraFile)}catch{}}
  msg.content.push({type:'tool_use',id,name:c.name,input});tools++;
  ev('content_block_start',{index,content_block:{type:'tool_use',id,name:c.name,input:{}}});ev('content_block_delta',{index,delta:{type:'input_json_delta',partial_json:JSON.stringify(input)}});ev('content_block_stop',{index})}
 msg.stop_reason=finish==='length'?'max_tokens':tools?'tool_use':'end_turn';
 if(!a.stream)return send(200,msg);
 ev('message_delta',{delta:{stop_reason:msg.stop_reason,stop_sequence:null},usage:msg.usage});ev('message_stop',{});res.end()}
exports.start=async c=>{cfg=c;if(c.extraFile&&!extra.size)try{for(const[k,v]of JSON.parse(fs.readFileSync(c.extraFile,'utf8')))extra.set(k,v)}catch{}if(!srv){srv=http.createServer(handle);await new Promise(r=>srv.listen(0,'127.0.0.1',r));port=srv.address().port}return{url:'http://127.0.0.1:'+port,token}};
