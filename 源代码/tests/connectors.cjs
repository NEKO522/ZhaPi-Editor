'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process')
const {defaults}=require('../src/providers.cjs')
const commands=[
 {op:'addClip',clip:{id:'cue-test',assetId:'cue-06',track:'sfx',atMs:5000,inMs:0,outMs:3000,gain:.55,trigger:true}},
 {op:'addEvent',event:{atMs:5000,name:'蓝脸与音乐',actions:[{op:'setCell',target:'p1.clinic.c02',patch:{iconId:'face-06',score:'−6'}},{op:'focus',target:'p1.clinic.c02',exclusive:'page'},{op:'playClip',clipId:'cue-test'}]}},
 {op:'addEvent',event:{atMs:8000,name:'收治',actions:[{op:'transfer',target:'p1.clinic.c02',to:'p1.ward.c07'}]}}
]
const payload={name:'compose_story',params:{note:'两组事件，确认后预览。',commandsJson:JSON.stringify(commands),seekMs:4000,endMs:10000}}
const responses={
 GPT:{output:[{type:'function_call',name:payload.name,arguments:JSON.stringify(payload.params)}]},
 Claude:{content:[{type:'tool_use',name:payload.name,input:payload.params}]},
 DeepSeek:{choices:[{message:{tool_calls:[{function:{name:payload.name,arguments:JSON.stringify(payload.params)}}]}}]},
 Gemini:{candidates:[{content:{parts:[{functionCall:{name:payload.name,args:payload.params}}]}}]}
}
module.exports=async env=>{
 const {run,check,command,poll,open,close,submit,providers,bench,root,results,shot,val,delay,change,setSave}=env
 const qafile=providers.file
 assert(qafile.startsWith(bench+path.sep))
 let seq=0,service='',mockMode='',transcript=[]
 const trace=[]
 async function request(method,params={},args=[]){
  const id=++seq
  const obj={jsonrpc:'2.0',id,method,params}
  const b=await new Promise((res,rej)=>{
   const p=cp.spawn(path.join(root,'vendor','ZhaPiMCP.exe'),args,{windowsHide:true,stdio:['pipe','pipe','pipe'],timeout:35000})
   let data='',error='';p.stdout.setEncoding('utf8').on('data',s=>data+=s)
   p.stderr.setEncoding('utf8').on('data',s=>error+=s)
   p.once('error',rej);p.once('close',c=>c===0?res(data):rej(Error(error||'MCP exit '+c)))
   p.stdin.on('error',()=>{});p.stdin.end(args.length?'':JSON.stringify(obj)+'\n','utf8')
  })
  const m=JSON.parse(b.trim());assert.equal(m.jsonrpc,'2.0')
  assert(!b.includes(root));assert(!b.includes('no-real-credential'))
  const name=args.length?'--ask '+args[1]:params.name||method
  const problem=m.error?.message||(m.result?.isError?m.result.content[0].text:'')
  trace.push({name,id,status:problem||'ok'})
  console.log('MCP',name,problem||'ok')
  if(problem)return {problem}
  return method==='tools/call'?JSON.parse(m.result.content[0].text):m.result
 }
 const invoke=(name,args)=>request('tools/call',{name,arguments:args||{}})
 const handle=async(task,ok=true)=>{
   const decision=await Promise.race([task.then(r=>({early:r})),poll("$('#dialog').open",80).then(()=>({ready:true}))])
   if(decision.early)throw Error('未出现预期确认框 '+JSON.stringify(decision.early).slice(0,200))
   if(ok)await submit();else await close()
   return task
 }
 const empty=async()=>{await run("loadProject(Z.build('case1',true),U.base).then(()=>true)");await command('tab:agent');assert.equal(await run('U.connected'),false);await command('bridge');await poll('U.connected')}
 const verify=async(label)=>{
   await poll('P().events.length===2&&U.clock.playing&&U.clock.time>=4000',100)
   await check(label+' · 预览 4–10 秒',`U.clock.segmentEnd===10000&&P().clips.length===1&&U.clock.time<8000`)
   await poll('U.clock.time>=5200',60)
   await check(label+' · 5 秒揭示与配对音',`getRuntime('p1.clinic.c02').o.iconId==='face-06'&&Z.inspect(P(),U.clock.time).active[0]?.id==='cue-test'&&U.clock.media.currentTime>=5`)
   await poll('U.clock.time>=8100',65)
   await check(label+' · 8 秒转入并保留去向',`getRuntime('p1.ward.c07').o.iconId==='face-06'&&getRuntime('p1.clinic.c02').o.destination.includes('07')&&getRuntime('p1.ward.c07').o.focus`)
   await poll('!U.clock.playing&&U.clock.time===10000',60)
 }
 providers.http=async(url,opts)=>{
    const provider=Object.keys(defaults).find(k=>url.startsWith(defaults[k].url+'/'))
    assert.equal(provider,service)
    const model=defaults[provider].model
    if(mockMode==='offline')throw Error('offline')
    if(mockMode==='limit')return {ok:false,status:429}
    if(mockMode==='format')return {ok:true,json:async()=>({})}
    if(url.endsWith('/models'))return {ok:true,json:async()=>provider==='Gemini'?{models:[{name:'models/'+model}]}:{data:[{id:model}]}}
    assert.equal(opts.method,'POST');assert.equal(opts.redirect,'error')
    const body=JSON.parse(opts.body),spec=body.tools[0]
    assert.equal((spec.function||spec.functionDeclarations?.[0]||spec).name,'compose_story')
    assert(opts.body.includes('p1.ward.c07'));assert(opts.body.includes('face-06'));assert(opts.body.includes('cue-06'))
    assert(!opts.body.includes('no-real-credential'));assert(!opts.body.includes(root))
    assert(!opts.body.includes('base64,')&&!opts.body.includes('file:///'))
    transcript.push({provider,model,path:url,requestBytes:Buffer.byteLength(opts.body),tool:'compose_story',transport:'HTTP 模拟，无真实云端请求'})
    return {ok:true,json:async()=>responses[provider]}
 }
 await empty()
 assert.equal((await request('initialize',{protocolVersion:'2025-11-25'})).serverInfo.name,'zhapi-studio')
 assert.equal((await request('tools/list')).tools.length,11)
 assert.equal((await invoke('assets.list',{query:'face-06'}))[0].pair,'cue-06')
 assert.equal((await invoke('project.inspect')).currentPage,'p1')
 results.push('MCP 进程初始化、工具发现、素材与当前工程读取')
 await run("loadProject(Z.build('case1',true),U.base).then(()=>true)")
 await check('切换工程后断开外部连接且清空对话', "!U.connected&&!U.message.length&&!U.prompt&&!U.pendingChat")
 const disconnected=(await request('tools/list')).problem
 assert(disconnected,'切换后旧的 MCP 连接不应有效')
 for(const provider of ['Claude','Gemini','DeepSeek','GPT']){
   service=provider
   await empty()
   await command('api-settings');await open()
   await val('apiName',provider,"$('#dialogForm')")
   await val('secret','no-real-credential-'+provider,"$('#dialogForm')")
   await val('enabled',true,"$('#dialogForm')")
   await env.click('#testApi')
   await poll("$('#apiResult').innerText.includes('已连通')",50)
   await submit()
   assert(!fs.readFileSync(qafile,'utf8').includes('no-real-credential'))
   await command('agent-example')
   const prompt=await run("U.prompt")
   await command('ask');await open()
   await check(provider+' · 内置待确认',`$('#dialogForm').innerText.includes('应用全部')&&P().events.length===0`)
   if(provider==='Claude')await shot('review-ai')
   await submit()
   await verify(provider+' 内置模拟')
   await command('undo')
   await check(provider+' · 内置整批撤销',`!P().events.length&&!P().clips.length`)
   await empty()
   const offer=await handle(request('tools/call',{},['--ask',provider,prompt]))
   assert.equal(offer.plan?.summary.length,3,JSON.stringify(offer))
   const arg={id:offer.plan.id,revision:offer.plan.revision}
   const applied=await handle(invoke('project.apply',arg))
   assert.equal(applied.count,3,JSON.stringify(applied))
   await verify(provider+' 外部模拟')
   assert.equal((await invoke('project.apply',arg)).duplicate,true)
   assert.equal((await invoke('timeline.query',{startMs:5000,endMs:9000})).events.length,2)
   assert.equal((await invoke('preview.seek',{atMs:6500})).active[0].sourceMs,1500)
   assert.equal((await invoke('preview.play',{startMs:8050,endMs:10000})).focus[0],'p1.ward.c07')
   assert.equal((await invoke('preview.pause')).playing,false)
   if(provider==='GPT'){
     setSave('mcp-save.zhp')
     await run("desktop.discard().then(()=>true)")
     const saved=await handle(invoke('project.save',{revision:applied.revision}))
     assert.equal(saved.ok,true,JSON.stringify(saved))
     const pack=fs.readFileSync(path.join(bench,'mcp-save.zhp'))
     assert(!pack.includes(Buffer.from('no-real-credential')))
   }
   const undid=await handle(invoke('project.undo',{revision:applied.revision}))
   assert.equal(undid.ok,true,JSON.stringify(undid))
   await check(provider+' · MCP 整批撤销',`!P().events.length&&!P().clips.length`)
 }
 const revision=await run('U.h.revision')
 const plan=await invoke('project.propose',{commands,revision})
 const args={revision,id:plan.id}
 assert.match((await handle(invoke('project.apply',args),false)).problem,/CANCELLED/)
 const wrong=JSON.parse(JSON.stringify(commands));wrong[0].clip.assetId='cue-77'
 assert.match((await invoke('project.propose',{commands:wrong,revision})).problem,/cue-77/)
 assert.match((await invoke('project.save',{path:'forbidden',revision})).problem,/参数/)
 const a=await invoke('project.propose',{commands,revision})
 await change('change("并发修改",p=>p.name="手工修改")')
 assert.match((await invoke('project.apply',{id:a.id,revision})).problem,/STALE_REVISION/)
 assert.match((await invoke('preview.seek',{atMs:-1})).problem,/范围/)
 await check('拒绝、无效资源、禁止路径、旧版本与越界预览',`P().name==='手工修改'&&P().events.length===0&&P().clips.length===0`)
 for(const [m,r] of [['offline',/连接失败/],['limit',/额度/],['format',/未返回/]]){
    mockMode=m
    const msg=await run("runAssistant('GPT','请求失败测试',true).then(()=>'unexpected').catch(e=>e.message)")
    assert.match(msg,r)
 }
 for(const n of Object.keys(defaults))await providers.set(n,{clear:true})
 await assert.rejects(()=>providers.key('GPT'),/启用/)
 assert.deepEqual(JSON.parse(fs.readFileSync(qafile,'utf8')),{})
 await command('bridge')
 await check('断网、限额和格式错误后工程保持可编辑，清除配置并关闭连接',`!U.connected&&!U.asking&&P().events.length===0&&P().name==='手工修改'`)
 assert.equal(transcript.length,8)
 fs.writeFileSync(path.join(bench,'agent-check.json'),JSON.stringify({mode:'仅模拟服务端响应。客户端、系统加密、实际窗口、stdio 与命名管道均真实运行。',transcript,trace},null,2))
}

