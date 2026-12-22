'use strict'
async function saveProject(mode='save'){
 const p=Z.clone(P())
 if(['personal','template'].includes(mode)){
   const q=await modal('另存为'+(mode==='personal'?'个人布局':'模板'),row('名称',field('name',p.name,'text','required'))+
   check('clear',false,'仅保留初始布局，清空示例时间轴')+
   `<div class="hint">清空会移除副本中的 ${p.events.length} 个事件、${p.clips.length} 个片段和 ${p.macros.length} 组自定义事件。当前打开的作品保持不变。</div>`,'保存')
   if(!q)return false
   p.name=q.name
   if(q.clear){p.events=[];p.clips=[];p.macros=[]}
 }
 const r=await desktop.save(p,mode)
 if(!r)return false
 U.templates=r.templates
 if(mode==='save'||mode==='as'){U.file=r.name;markDirty(false);clearTimeout(U.saving)}
 toast('已保存 · '+r.name)
 return true
}
async function continueAfterSave(){
 if(!U.dirty)return true
 const ans=await modal('保留当前修改？',`<div class="prose">《${esc(P().name)}》有未保存的修改。</div><button type="button" class="soft" id="skipSave">放弃当前修改</button><input data-k="skip" type="hidden" value="">`,'保存后继续',(f,d)=>$('#skipSave',f).onclick=()=>{$('[data-k=skip]',f).value='yes';d.finish('ok')})
 if(!ans)return false
 if(ans.skip)return true
 return saveProject()
}
async function openFile(name=''){
 if(!await continueAfterSave())return
 const q=await desktop.open(name)
 if(q){await loadProject(q.project,q.library,q.name);if(q.bad?.length)toast('有损坏的资源，请重新定位',true)}
}
async function newFile(key,clean=false){
 if(!await continueAfterSave())return
 U.clock.pause();const p=Z.build(key,clean)
 const q=await desktop.discard();await loadProject(p,q.library)
 toast('已打开可编辑副本')
}
async function templates(){
 const options=[['case2','医院 · 6 + 6','精神科，同一格反复变更'],['case1','血液内科 · 6 + 8','涂片、交班与随访'],['case3','码头 · 4 + 4','锚地、警报与错位动画'],['case4','多区急诊','四分区、通知和换页'],['short','门诊 02 → 病房 07','14.5 秒的转床演示'],['blank','空白工程','从空白的 3:4 画布开始']]
 U.clock.pause()
 const result=await modal('选择模板',`<div class="template-list">${options.map(([v,n,d])=>`<button type="button" class="template" data-new="${v}"><canvas></canvas><b>${n}</b><small>${d}</small></button>`).join('')}</div>${U.templates.length?'<strong>个人布局</strong><div class="row wrap">'+U.templates.map((name,i)=>`<button type="button" class="soft" data-new="my${i}">${esc(name)}</button>`).join('')+'</div>':''}${check('clean',true,'新建时仅保留初始布局，取消勾选可打开完整示例时间轴')}${field('key','','hidden')}`,null,(f,d)=>{
   for(const b of $$('[data-new]',f)){
    const key=b.dataset.new
    b.onclick=()=>{$('[data-k=key]',f).value=key;d.finish('ok')}
    const c=$('canvas',b)
    if(c){
     const p=Z.build(key);U.r.prepare(p).then(()=>U.r.paint(c,Z.evaluate(p,0),306,408)).catch(fail)
    }
   }
 },true)
 if(result?.key){
   if(/^my\d+$/.test(result.key))return openFile(U.templates[+result.key.slice(2)])
   return newFile(result.key,result.clean&&!['short','blank'].includes(result.key))
 }
}
async function pagesDialog(){
 const pg=currentPage(),p=P()
 const a=await modal('页面管理',`<div class="stack">${p.pages.map((g,i)=>`<div class="row"><span class="push ellipsis">${i+1}　${esc(g.name)} ${p.startPage===g.id?'<small class="accent">· 起始</small>':''}</span>${btn('page-view:'+g.id,'查看','','','tiny soft')}${btn('page-start:'+g.id,'设为起始','','','tiny')}${btn('page-up:'+g.id,'','up','向前','tiny subtle',!i?'disabled':'')}${btn('page-down:'+g.id,'','down','向后','tiny subtle',i+1===p.pages.length?'disabled':'')}${btn('page-delete:'+g.id,'','trash','删除页面','tiny subtle',p.pages.length<2?'disabled':'')}</div>`).join('')}</div>${pair(btn('page-add','新建页面','plus','','soft'),btn('page-copy','复制当前页','copy','','soft'))}<hr><div class="hint">查看页面便于排版。只有添加换页事件，作品才会在指定时刻切换。</div>${row('切到页面',selectField('next',p.pages.find(g=>g.id!==pg.id)?.id,p.pages.map(g=>[g.id,g.name])))}${row('作品时间',field('time',fmt(tNow())))}${check('reset',true,'进入时清空目标页此前的变更')}${check('stop',false,'离开当前页时停止音乐')}${check('inherit',false,'继承同名分区内相同编号的格子状态')}`,'插入换页事件')
 if(!a)return
 const next=Z.getPage(p,a.next)
 const inherit=[]
 if(a.inherit)for(const g of pg.objects.filter(o=>o.cells)){
   const dest=next.objects.find(q=>q.name===g.name&&q.cells)
   if(dest)for(const c of g.cells){const to=dest.cells.find(d=>d.no===c.no);if(to)inherit.push({from:c.id,to:to.id})}
 }
 addEvent([Z.go(next.id,{reset:a.reset,stopMusic:a.stop,inherit})],'切换 · '+next.name,'page',Z.ms(a.time))
}
async function exportFile(){
 U.clock.pause();$('#audition').pause()
 const errors=await preflight(false)
 const bad=errors.filter(w=>w.level==='error')
 if(bad.length){U.right='check';inspectPanel();toast('请先修复 '+bad.length+' 项错误',true);return}
 const cv=P().canvas
 const result=await modal('导出作品',row('文件名',field('name',P().name,'text','required'))+
 row('输出格式',selectField('type','mp4',[['mp4','MP4 视频 · H.264 + AAC'],['exe','独立播放 EXE · Windows x64']]))+
 '<div class="stack" id="vidOptions">'+row('画面尺寸',selectField('scale','1',[['1',cv.width+' × '+cv.height+'　原尺寸'],['1.5',Math.round(cv.width*.75)*2+' × '+Math.round(cv.height*.75)*2+'　高清']]))+
 row('帧率',selectField('fps',P().fps,[24,25,27,30,50,60]))+'</div><div id="exeTip" hidden class="hint">单个离线 EXE 内含运行时、字体、画面和声音。首次启动解包到当前用户缓存，文件约 180 MB 起。</div>'+
 (errors.length?`<div class="warnline">${errors.length} 项提示，仍可继续。<div class="hint">${errors.slice(0,4).map(x=>esc(fmt(x.at)+' '+x.msg)).join('<br>')}</div></div>`:'<div class="accent">✓　工程检查通过</div>')+
 '<small>仅用于你有权使用的素材。默认原声音源的公开分发条件尚待核实。</small>','选择位置并导出',f=>{
   $('[data-k=type]',f).onchange=e=>{$('#vidOptions').hidden=e.target.value==='exe';$('#exeTip').hidden=e.target.value!=='exe'}
 })
 if(!result)return
 const p=P(),width=Math.round(cv.width*+result.scale/2)*2,height=Math.round(cv.height*+result.scale/2)*2
 const abort=new AbortController()
 U.progress=abort
 const update=(n,label)=>{const el=$('#meter');if(el){el.value=n;$('#progressText').textContent=label}}
 U.report=update
 try{
   let finished=false
   const dialog=modal('导出中','<progress id="meter" max="1" value=".01"></progress><div id="progressText" class="muted">选择输出位置…</div>',null,null,false,'取消导出')
   dialog.then(()=>{if(!finished&&U.progress===abort){abort.abort();desktop.cancel().catch(fail)}})
   const prepared=await desktop.prepare(p,result.type,{name:result.name,width,height,fps:+result.fps})
   if(!prepared){finished=true;if($('#meter')&&$('#dialog').open)$('#dialog').finish('cancel');return}
   if(abort.signal.aborted){await desktop.cancel();return}
   let out
   if(result.type==='mp4'){
      await Z.frames(p,U.r,width,height,+result.fps,(n,b)=>desktop.frame(n,b),abort.signal,(n,total)=>update(n/total*.48,'绘制画面　'+n+' / '+total))
      out=await desktop.finish()
   }else out=await desktop.exe()
   finished=true
   if($('#dialog').open)$('#dialog').finish('cancel')
   await dialog
   if(await ask('导出完成',out.name+'\n'+(out.frames?out.frames+' 帧 · '+width+' × '+height:Math.round(out.size/1e6)+' MB · 单文件离线播放')+(out.overloads?'\n混音存在峰值削波，请降低音量。':''),'打开所在文件夹'))await desktop.showFile()
 }catch(e){
   await desktop.cancel()
   if($('#dialog').open)$('#dialog').finish('cancel')
   if(!abort.signal.aborted)throw e
   toast('已取消导出')
 }finally{U.progress=null;U.report=null}
}
async function inputs(){
 if(U.inputPending)await U.inputPending
 const report=U.inputReport||[]
 const rows=report.map(q=>`<div class="row"><span class="push">${esc(q.name)} <small>${q.w} × ${q.h} · ${q.duration.toFixed(2)} s</small></span><span class="${q.ok?'accent':'hot'}">${q.ok?'一致':esc(q.error)}</span></div>`).join('')
 if(await modal('原片核对',rows+'<div class="hint">对照名称、时长、视频与音频流及 SHA-256。找不到原片也可使用随附素材进行创作。</div>','重新定位素材目录')){
   const data=await desktop.inputFolder(true)
   if(data){U.inputReport=data;return inputs()}
 }
}
async function sourceInfo(){
 const a=activeImage();if(!a)return
 const snd=a.kind==='image'?asset(paired(a.id)):a
 const body=(a.kind==='image'?`<div class="dialog-cols"><img class="preview-img" src="${assetUrl(a.raw||a.src)}"><img class="preview-img" src="${assetUrl(a.src)}" style="background:#e0f6fa"></div>`:'')+
 `<div class="prose">${esc(a.name)} · ${esc(a.id)}\n${esc(a.status)}\n来源　${esc(a.source)} ${a.startMs!=null?fmt(a.startMs)+' – '+fmt(a.endMs):''}\n${a.author?esc(a.author):''}</div>`+
 (a.kind==='image'?row('配对声音',selectField('pair',snd?.id||'',assetOptions('audio','取消联动'))):'')+
 (snd?`<div class="hint">${esc(snd.name)}　${fmt(snd.duration)}<br>${snd.candidate?'候选线索（待核）　'+esc(snd.candidate):''}</div>${btn('listen:'+snd.id,'试听此声音','volume','','soft')}`:'')+
 (a.id.startsWith('user-')?btn('relink:'+a.id,'重新定位 / 替换素材','open','','soft'):'')
 const q=await modal('素材信息',body,a.kind==='image'?'保存项目配对':null)
 if(q&&a.kind==='image')change('保存配对',p=>{p.pairs=p.pairs.filter(v=>v.iconId!==a.id);p.pairs.push({iconId:a.id,audioId:q.pair})})
 $('#audition').pause()
}
