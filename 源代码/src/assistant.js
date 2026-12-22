'use strict'
function agentPanel(b){
 const selected=U.provider||'GPT'
 b.innerHTML=`<div class="library-head"><div class="row"><select data-k="provider">${opts(Object.keys(U.providers).map(k=>[k,k+(U.providers[k].enabled&&U.providers[k].configured?' · 已启用':'')]),selected)}</select>${btn('api-settings','','settings','API 设置','soft')}</div>
 <div class="row"><span class="muted">创作范围</span>${selectField('scope',U.scope||'page',[['page','当前页'],['object','所选对象'],['range','循环区间']],'class="push"')}</div></div>
 <div id="messages">${U.message.length?U.message.map(m=>`<div class="message ${m.by==='me'?'user':''}">${esc(m.text)}</div>`).join(''):`<div class="stack"><strong>编排一段故事</strong><div class="hint">可以说“第 5 秒揭示门诊 02，用 face-06，播放配套声音”。先查看变更，再决定是否应用。</div>${btn('agent-example','填入示例指令','magic','','soft')}</div>`}</div>
 <div class="agent-footer stack">${U.pendingChat?btn('review','查看待应用的修改','inspect','','soft'):''}${area('prompt',U.prompt||'',3,'placeholder="描述你想做的修改…" maxlength="6000"')}<div class="row">${btn('bridge',U.connected?'MCP 已开启':'连接 MCP','link','外部智能体',U.connected?'on tiny':'tiny subtle')}<span class="push"></span>${btn('ask',U.asking?'生成中':'发送','send','','primary',U.asking?'disabled':'')}</div></div>`
 const el=$('#messages',b);el.scrollTop=el.scrollHeight
 $('[data-k=prompt]',b).oninput=e=>U.prompt=e.target.value
}
async function apiSettings(){
 let name=U.provider||'GPT'
 const formBody=()=>{const item=U.providers[name]
 return row('服务商',selectField('apiName',name,Object.keys(U.providers)))+row('模型 ID',field('model',item.model,'text','list="models"'))+'<datalist id="models"></datalist>'+
 row('API Key',field('secret','','password',`placeholder="${item.configured?'已保存，留空则不更改':'请填写自己的密钥'}" autocomplete="off"`))+check('enabled',item.enabled,'启用该服务，允许测试连接和发送创作请求')+
 '<div class="hint">密钥由本机 Windows 账户加密保护。对话会发送当前指令、同一服务最近 6 条对话、所选文字、工程结构与素材名称。不会上传原片、音频或本地路径。</div>'+
 `<div class="row"><button type="button" id="testApi" class="soft">保存并测试连接</button><button type="button" id="clearApi" class="danger">清除此家设置</button></div><div id="apiResult" class="hint"></div>`}
 let save
 const q=await modal('智能体设置','<div id="aifields" class="stack"></div>','保存',form=>{
   const el=k=>$('[data-k='+k+']',form)
   save=async()=>{U.providers=await desktop.configure(name,{key:el('secret').value,model:el('model').value.trim(),enabled:el('enabled').checked});el('secret').value='';U.provider=name;setLocal('provider',name)}
   const draw=()=>{
     $('#aifields',form).innerHTML=formBody()
     el('apiName').onchange=e=>{name=e.target.value;draw()}
     $('#clearApi',form).onclick=async()=>{U.providers=await desktop.configure(name,{clear:true});draw();$('#apiResult').textContent='已清除'}
     $('#testApi',form).onclick=async()=>{
       const m=$('#apiResult',form);m.textContent='正在测试连接…'
       try{
         await save()
         const ids=await desktop.models(name)
         $('#models',form).innerHTML=opts(ids,'');m.textContent='已连通，返回 '+ids.length+' 个模型。可在模型 ID 中选择。'
       }catch(e){m.textContent=e.message.replace(/^Error invoking.*?Error: /,'')}
     }
   }
   draw()
 })
 if(q)await save()
 if(U.tab==='agent')leftPanel()
}
function agentContext(prompt,provider){
 if(U.scope==='range'&&!U.loop)throw Error('请先拖动时间标尺选择区间')
 if(U.scope==='object'&&!U.sel.length)throw Error('请先选择要编辑的对象')
 const scope=U.scope==='range'?{startMs:U.loop[0],endMs:U.loop[1]}:{mode:U.scope}
 scope.page=U.page||undefined
 return {prompt,conversation:U.message.filter(m=>m.provider===provider).slice(-6).map(m=>({role:m.by==='me'?'user':'assistant',text:m.text.slice(0,3000)})),project:Z.context(P(),lib(),tNow(),U.sel.at(-1),scope)}
}
async function runAssistant(provider=U.provider||'GPT',prompt=U.prompt,external=false){
 if(!prompt?.trim())throw Error('请先输入创作指令')
 if(U.asking)throw Error('正在等待上一次请求')
 if(!U.providers[provider]?.enabled||!U.providers[provider]?.configured){
   if(!external)await apiSettings()
   if(!U.providers[provider]?.enabled||!U.providers[provider]?.configured)throw Error('请配置并启用 '+provider)
 }
 const session=U.h,revision=U.h.revision
 const req=agentContext(prompt,provider)
 U.asking=true;U.prompt='';U.message.push({by:'me',text:prompt,provider});if(U.tab==='agent')leftPanel()
 try{
   const out=await desktop.chat(provider,req)
   if(U.h!==session||revision!==session.revision)throw Error('STALE_REVISION 生成期间工程已变化，请重新读取')
   if(external&&!U.connected)throw Error('连接已关闭')
   U.message.push({by:'ai',text:out.note,provider})
   const plan=out.commands.length?U.h.propose(out.commands,revision):null
   if(plan)U.pendingChat={plan,out}
   if(!external){
     if(plan)await review()
     else if(out.seekMs>=0){jump(out.seekMs);if(out.endMs>out.seekMs)await play(out.endMs)}
   }
   return {note:out.note,plan,seekMs:out.seekMs,endMs:out.endMs}
 }catch(e){if(!external&&session===U.h){U.prompt=prompt;U.message.push({by:'ai',text:e.message})}throw e}
 finally{U.asking=false;if(U.tab==='agent')leftPanel()}
}
async function review(offer=U.pendingChat,external=false){
 if(!offer)return
 const {plan,out}=offer,session=U.h,details=session.offers.get(plan.id)
 if(!details)throw Error('计划已过期')
 if(plan.revision!==session.revision)throw Error('工程版本已变化，请重新提出修改')
 const description=plan.summary.map(o=>`<div class="plan"><small class="mono">${fmt(o.atMs||0)}</small>　<b>${esc(o.title)}</b><div class="hint">${esc(o.details)}</div></div>`).join('')
 const result=await modal('确认应用 '+plan.summary.length+' 项修改',description+plan.conflicts.map(c=>`<div class="hot">${esc(c.msg)}</div>`).join('')+
 `<details><summary>查看完整命令</summary><pre>${esc(JSON.stringify(details.commands,null,2))}</pre></details>`+
 (out?.seekMs>=0?check('preview',true,'应用后从 '+fmt(out.seekMs)+' 预览'):'')+'<small>整批操作可一次撤销。</small>','应用全部',null,true)
 if(U.pendingChat?.plan.id===plan.id)U.pendingChat=null
 if(U.h!==session)throw Error('工程已切换')
 if(external&&!U.connected)throw Error('连接已关闭')
 if(!result&&!external){session.offers.delete(plan.id);return}
 const applied=session.apply(plan.id,plan.revision,!!result)
 if(result.preview){U.loop=null;jump(out.seekMs);if(out.endMs>out.seekMs)await play(out.endMs)}
 return applied
}
async function externalCall(method,a){
 if(!U.connected)throw Error('连接已关闭')
 if($('#dialog').open)throw Error('编辑器内有未完成的对话框')
 const revision=U.h.revision,t=tNow(),p=P(),session=U.h
 const status=()=>({...Z.inspect(P(),U.clock.time),playing:U.clock.playing,revision:U.h.revision})
 if(method==='project.inspect')return Z.context(p,lib(),t,U.sel.at(-1),{page:U.page})
 if(method==='assets.list')return lib().filter(x=>(x.id+x.name).includes(a.query||'')).map(({id,name,kind,pair,duration,missing})=>({id,name,kind,pair,duration,missing}))
 if(method==='timeline.query'){
   const lo=a.startMs??0,hi=a.endMs??p.duration
   if(lo<0||hi>p.duration||hi<=lo)throw Error('查询时间超出范围或区间为空')
   return {revision,events:p.events.filter(e=>e.atMs>=lo&&e.atMs<hi),clips:p.clips.filter(c=>c.atMs<hi&&c.atMs+Z.span(c)>lo)}
 }
 if(method==='project.propose')return session.propose(a.commands,a.revision)
 if(method==='project.apply'){
    if(session.done.has(a.id))return session.apply(a.id,a.revision,false)
    const plan=session.offers.get(a.id)
    if(!plan||a.revision!==revision||plan.revision!==revision)throw Error('STALE_REVISION 无有效计划')
    return review(U.pendingChat?.plan.id===a.id?U.pendingChat:{plan},true)
 }
 if(method==='project.undo'||method==='project.save'){
    if(a.revision!==revision)throw Error('STALE_REVISION 工程已变更')
    const ok=await ask('外部智能体请求',method==='project.undo'?'撤销上一次工程操作？':'保存当前工程？','允许')
    if(!ok||!U.connected)throw Error('CANCELLED 操作未获确认')
    if(session!==U.h||revision!==U.h.revision)throw Error('STALE_REVISION')
    return method==='project.undo'?{ok:session.undo(),revision:session.revision}:{ok:await saveProject(),revision}
 }
 if(method==='assistant.propose'){
   if(!Object.hasOwn(U.providers,a.provider))throw Error('服务不可用')
   if(!await ask('使用 '+a.provider+' 生成提案','将发送下列指令、同一服务最近 6 条对话、当前范围内的工程结构、选中文字和素材名称。\n\n'+a.prompt,'发送')||!U.connected)throw Error('CANCELLED')
   return runAssistant(a.provider,a.prompt,true)
 }
 if(method.startsWith('preview.')){
   if([a.startMs,a.atMs,a.endMs].some(n=>n!=null&&(!Number.isInteger(n)||n<0||n>p.duration)))throw Error('时间超出范围')
   if(method==='preview.play'&&a.endMs!=null&&a.endMs<=(a.startMs??t))throw Error('预览终点需晚于起点')
   U.clock.pause()
   if(method==='preview.seek')jump(a.atMs)
   if(method==='preview.play'){U.loop=null;jump(a.startMs??t);await play(a.endMs)}
   return status()
 }
 throw Error('未知工具')
}
function bindExternal(){
 desktop.onexternal(({id,method,params})=>externalCall(method,params).then(result=>desktop.respond(id,{result})).catch(e=>desktop.respond(id,{error:e.message})))
}
