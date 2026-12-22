'use strict'
function viewPage(id){U.clock.pause();U.page=id;clearFocus();U.right='prop';refresh(true)}
async function removeSelected(){
 if(U.evs.length||U.clips.length){
   const count=U.evs.length+U.clips.length
   if(count>1&&!await ask('删除选择','将移除 '+count+' 项，可以整批撤销。','删除'))return
   change('移除时间轴内容',p=>{removeClips(p,U.clips);removeEvents(p,U.evs)});clearFocus();return
 }
 if(!ref())return
 if(ref().parent)return resetCell()
 const ids=U.sel,all=ids.flatMap(k=>[k,...(ref(k).o.cells||[]).map(c=>c.id)])
 const impacted=listNames(all)
 if(impacted.length){await ask('对象仍被引用','请先移除或改指以下事件，再删除对象。\n'+impacted.join('\n'),'知道了');return}
 change('删除画布对象',p=>{for(const g of p.pages)g.objects=g.objects.filter(o=>!ids.includes(o.id))})
}
function duplicate(){
 if(U.evs.length||U.clips.length){
   const eventIds=[],clipIds=[]
   change('复制时间轴内容',p=>{
    for(const id of U.evs){
      const src=p.events.find(e=>e.id===id),e=Z.clone(src);e.id=Z.uid('event');e.name+=' 副本';e.atMs=Math.min(e.atMs+500,p.duration-1)
      e.actions.forEach(a=>{
       if(a.op!=='playClip')return
       const c=Z.clone(p.clips.find(c=>c.id===a.clipId));a.clipId=c.id=Z.uid('clip');c.atMs=e.atMs+(a.offsetMs||0)
       p.clips.push(c)
      })
      eventIds.push(e.id);p.events.push(e)
    }
    for(const id of U.clips){
      const c=Z.clone(p.clips.find(k=>k.id===id));c.id=Z.uid('clip');c.atMs=Math.min(c.atMs+Z.span(c),p.duration-1);c.trigger=false
      clipIds.push(c.id);p.clips.push(c)
    }
   })
   if(eventIds.length)chooseEvent(eventIds[0]);else if(clipIds.length)chooseClip(clipIds[0])
 }else if(ref()&&!ref().parent){
    const r=ref(),{copy}=Z.duplicate(r.o);copy.x+=15;copy.y+=15;copy.locked=false
    change('复制窗口',p=>Z.getPage(p,r.page.id).objects.push(copy));selectObject(copy.id)
 }
}
async function importMedia(kind=null){
 const items=await desktop.import(kind)
 if(!items.length)return
 change('导入个人素材',p=>{for(const item of items)if(!p.resources.some(r=>r.id===item.id))p.resources.push(item)})
 U.tab='assets';U.assetTab='personal';U.kind=items[0].kind;U.assetId=items[0].id;U.filter='';leftPanel()
}
async function relink(id){
 const a=asset(id)
 if(!a)return
 if(P().resources.some(x=>x.id===id)){
   const [item]=await desktop.replace(id);if(!item)return
   U.missing.delete(id);change('重新定位个人素材',p=>{p.resources[p.resources.findIndex(x=>x.id===id)]=item},true)
 }else{
   const item=await desktop.relink(id)
   if(!item)return
   U.base[U.base.findIndex(a=>a.id===id)]=item;U.missing.delete(id)
   U.r=new Z.Renderer(lib());await U.r.prepare(P());refresh()
 }
 await preflight()
}
function listen(id){
 const a=asset(id),audio=$('#audition')
 if(!a||a.kind!=='audio')throw Error('没有可试听的配套声音')
 U.clock.pause()
 if(audio.dataset.id===id&&!audio.paused){audio.pause();return}
 audio.dataset.id=id;audio.src=assetUrl(a.src);audio.volume=.6
 return audio.play().catch(()=>toast('无法试听 '+a.name,true))
}
async function workspaceSettings(){
 const p=U.prefs
 const q=await modal('工作区设置','<small>仅保存在本机，作品和导出不受影响。拖动面板右上角的点阵即可浮动，点击可恢复停靠。</small>'+
 [['left','素材面板'],['right','属性面板'],['bottom','时间轴']].map(([k,v])=>row(v,`<div class="row">${color(k,p[k]?.color,'#202328')}${check('float-'+k,!!p[k]?.floating,'浮动')}</div>`)).join('')+
 row('强调色',color('accent',p.accent,'#66dfc2'))+btn('reset-desk','恢复默认工作区','undo','','soft'),'应用')
 if(!q)return
 for(const k of ['left','right','bottom']){
  p[k]??={}
  if(!!p[k].floating!==q['float-'+k])dockPanel(k,q['float-'+k])
  p[k].color=q[k]
 }
 p.accent=q.accent;saveDesk();applyDesk()
}
function resetLayout(){
 const p=P()
 if(!p.template)throw Error('此工程没有内置位置预设')
 const base=Z.build(p.template,true),map=Z.index(base)
 change('恢复预设位置',next=>{
  for(const g of next.pages)for(const o of g.objects){
    const orig=map.get(o.id)?.o
    if(!orig)continue
    for(const k of ['x','y','w','h','radius','rotation','z','scale','shape','points','locked']){
     if(orig[k]===undefined)delete o[k]
     else o[k]=Z.clone(orig[k])
    }
    for(const c of o.cells||[])for(const k of ['dx','dy','rotation','scale','z'])delete c[k]
  }
 })
}
function arrange(type){
 const refs=U.sel.map(k=>ref(k)).filter(r=>r&&!r.parent)
 if(!refs.length)throw Error('请先选择一个或多个窗口')
 const cv=P().canvas
 const low=Math.min(...refs.map(r=>r.o.x)),high=Math.max(...refs.map(r=>r.o.x+r.o.w))
 const top=Math.min(...refs.map(r=>r.o.y)),bottom=Math.max(...refs.map(r=>r.o.y+r.o.h))
 change('窗口对齐与层级',p=>{
  for(const r of refs){
   const o=r.o,v=refs.length===1
   const values={left:{x:v?0:low},right:{x:(v?cv.width:high)-o.w},center:{x:Math.round(((v?cv.width:low+high)-o.w)/2)},top:{y:v?0:top},bottom:{y:(v?cv.height:bottom)-o.h},middle:{y:Math.round(((v?cv.height:top+bottom)-o.h)/2)},front:{z:Math.max(...currentPage().objects.map(a=>a.z||0))+1},back:{z:Math.min(...currentPage().objects.map(a=>a.z||0))-1}}
   patchAt(p,[o.id],values[type],'调整窗口')
  }
 })
}
async function pageOperation(cmd,id){
 const pages=P().pages,idx=pages.findIndex(g=>g.id===id)
 if(cmd==='page-view')return viewPage(id)
 if(cmd==='page-delete'){
   if(pages.length<2)return
   const ids=[...Z.index(P())].filter(([,r])=>r.page.id===id).map(([k])=>k)
   const used=listNames(ids)
   if(used.length)return ask('页面正在使用','请先调整相关事件\n'+used.join('\n'),'知道了')
   if(!await ask('删除页面','删除《'+pages[idx].name+'》及页面内对象？','删除'))return
 }
 let go=''
 change('页面管理',p=>{
   const a=p.pages
   if(cmd==='page-add'||cmd==='page-copy'){
      const g=cmd==='page-add'?{id:Z.uid('page'),name:'第 '+(a.length+1)+' 页',objects:[]}:Z.duplicate(Z.getPage(p,currentPage().id)).copy
      a.push(g);go=g.id
   }
   if(cmd==='page-start')p.startPage=id
   if(cmd==='page-delete'){a.splice(idx,1);if(id===p.startPage)p.startPage=a[0].id}
   if(cmd==='page-up'||cmd==='page-down'){
     const next=idx+(cmd==='page-up'?-1:1)
     if(next>=0&&next<a.length)[a[next],a[idx]]=[a[idx],a[next]]
   }
 })
 if(go)viewPage(go)
 else if(cmd!=='page-delete')await pagesDialog()
}
async function lockToggle(id){
 const r=ref(id)
 if(r?.parent)id=r.parent.id
 const ids=id?[id]:currentPage().objects.map(o=>o.id)
 const lock=!ids.some(k=>ref(k)?.o.locked)
 change('位置锁定',p=>{const m=Z.index(p);for(const k of ids)if(m.get(k))m.get(k).o.locked=lock})
}
async function command(raw,anchor){
 const [cmd,k]=raw.split(':'),r=ref(),o=r?.o,e=currentEvent(),c=currentClip()
 const dialog=$('#dialog')
 if(cmd==='dismiss'){dialog.finish('cancel');return}
 if(dialog.open&&!['listen'].includes(cmd)){
   dialog.finish('cancel');await Promise.resolve()
 }
 if(cmd.startsWith('add-')&&Object.hasOwn(layerNames,cmd.slice(4)))return insertObject(cmd.slice(4))
 if(cmd.startsWith('page-')&&cmd!=='page-lock')return pageOperation(cmd,k)
 switch(cmd){
 case 'file-menu':return popup(anchor,[['templates','新建作品','plus','Ctrl+N'],['open','打开工程或模板','open','Ctrl+O'],['recover','恢复上次编辑','undo'], '-', ['save','保存工程','save','Ctrl+S'],['as','另存为…','copy','Ctrl+Shift+S'],['pack','打包工程与素材','export'],['template','另存为模板','file'],['personal','保存个人布局','layers'],'-',['import','导入素材','import'],['inputs','核对原片','inspect'],['export','导出作品','export','Ctrl+E'],'-',['settings','工作区设置','settings'],['help','使用说明','help']])
 case 'templates':return templates()
 case 'open':return openFile()
 case 'save':case 'as':case 'pack':case 'personal':case 'template':return saveProject(cmd)
 case 'export':return exportFile()
 case 'project':clearFocus();U.right='prop';inspectPanel();drawOverlay();$('[data-k="p.name"]')?.focus();return
 case 'recover':{if(U.dirty&&!await continueAfterSave())return
    if(!(await desktop.boot()).restore)throw Error('没有可恢复的自动存档')
    const data=await desktop.recover();U.recoveryPending=false;return loadProject(data.project,data.library,'',true)}
 case 'undo':case 'redo':U.clock.pause();return U.h.undo(cmd==='redo')
 case 'settings':return workspaceSettings()
 case 'reset-desk':U.prefs={};saveDesk();applyDesk();drawTimeline(true);return
 case 'help':return desktop.docs()
 case 'inputs':return inputs()
 case 'relink':return relink(k)
 case 'preflight':return preflight()
 case 'issue':return gotoIssue(+k)
 case 'tab':U.tab=k;leftPanel();return
 case 'rtab':U.right=k;inspectPanel();return
 case 'mode':U.mode=k;inspectPanel(true);return
 case 'library':U.assetTab=k;U.assetId='';U.filter='';leftPanel();return
 case 'kind':U.kind=k;U.assetId='';renderAssets();return
 case 'import':return importMedia()
 case 'listen':return listen(k)
 case 'insert-sound':return audioOnly(k)
 case 'source':return sourceInfo()
 case 'background':return setBackground(U.assetId)
 case 'apply-asset':return assignAsset(U.assetId)
 case 'add-music':return audioOnly(U.assetId,'music')
 case 'quality':change('切换图标版本',p=>p.canvas.quality=p.canvas.quality==='raw'?'src':'raw');return
 case 'info':return ask('素材操作','单击可查看并试听，双击或拖动可应用。右键图标可只用图或声音，点「…」查看来源与配对。素材库的修复版采用原片局部遮罩与保守放大。动态项按原片时间戳播放。','知道了')
 case 'image-only':return assignAsset(k,'image')
 case 'sound-only':return assignAsset(k,'sound')
 case 'pair':return assignAsset(k,'pair')
 case 'object':return selectObject(k)
 case 'expand':if(U.expanded.has(k))U.expanded.delete(k);else U.expanded.add(k);leftPanel(true);return
 case 'visible':return editSelection({hidden:!getRuntime(k).o.hidden},'显示或隐藏',false,[k])
 case 'togglelock':return lockToggle(k)
 case 'lock':return lockToggle(o?.id)
 case 'page-lock':return lockToggle()
 case 'parent':return selectObject(r.parent.id)
 case 'pages':return pagesDialog()
 case 'object-menu':return popup(anchor,Object.keys(layerNames).map(a=>['add-'+a,layerNames[a],typeIcon(a)]))
 case 'align':return popup(anchor,[['left','左对齐'],['center','水平居中'],['right','右对齐'],['top','顶端对齐'],['middle','垂直居中'],['bottom','底部对齐'],'-',['front','置于顶层','up'],['back','移到底层','down']])
 case 'front':case 'back':case 'left':case 'right':case 'top':case 'bottom':case 'middle':case 'center':return arrange(cmd)
 case 'reset-layout':return resetLayout()
 case 'duplicate':return duplicate()
 case 'delete':return removeSelected()
 case 'magnet':U.magnet=!U.magnet;viewerBar();return
 case 'zoom-in':case 'zoom-out':case 'fit':return zoom(cmd==='fit'?0:cmd==='zoom-in'?.12:-.12)
 case 'large':document.body.classList.toggle('large');U.zoom=0;resizeCanvas();return
 case 'follow':return editSelection(Object.fromEntries(['fill','headerColor','ink','stroke','highlight','headerInk','known','muted'].map(k=>[k,''])),'恢复全局样式')
 case 'legend':return legendDialog()
 case 'vertex+':case 'vertex-':{
  const pts=Z.clone(getSelection().o.points)
  if(cmd==='vertex+'){let best=-1,k=0;pts.forEach(([x,y],i)=>{const [a,b]=pts[(i+1)%pts.length],v=Math.hypot(x-a,y-b);if(v>best){best=v;k=i}})
   const [x,y]=pts[k],[a,b]=pts[(k+1)%pts.length];pts.splice(k+1,0,[(x+a)/2,(y+b)/2])}
  else if(pts.length>3)pts.pop()
  return editSelection({points:pts},'改变多边形')
 }
 case 'bold-span':case 'color-span':{
  const area=$('#inspector textarea[data-k="obj.text"]')
  const a=area.selectionStart,b=area.selectionEnd
  if(a===b)throw Error('请在文字框内选择需要修改的一段')
  let left='**',right='**'
  if(cmd==='color-span'){const q=await modal('局部变色',row('颜色',color('ink','#c73532')));if(!q)return;left='['+q.ink+']';right='[/]'}
  return editSelection({text:area.value.slice(0,a)+left+area.value.slice(a,b)+right+area.value.slice(b)},'修改文字样式')
 }
 case 'save-palette':{const name=await textPrompt('保存配色','方案名','我的配色');if(name)change('保存配色',p=>p.palettes.push({name,data:Z.clone(p.canvas.palette)}));return}
 case 'reset-cell':return resetCell()
 case 'align-cell':return editSelection({dx:0,dy:0,scale:1,z:0,rotation:0},'恢复网格')
 case 'focus':return addEvent([Z.select(o.id)],'焦点 · '+Z.desc(r))
 case 'reveal':return editAction(-1,true,{op:'setCell',target:o.id})
 case 'animate':return editAction(-1,true,{op:'animate',target:o.id})
 case 'transfer':return editAction(-1,true,{op:'transfer',target:o.id})
 case 'event':return chooseEvent(k)
 case 'action-add':return editAction()
 case 'action-edit':return editAction(+k)
 case 'add-event':return editAction(-1,true)
 case 'action-up':case 'action-down':case 'action-del':
   if(cmd==='action-del'&&e.actions.length===1)return removeSelected()
   return change('调整动作',p=>{const x=p.events.find(t=>t.id===e.id).actions,i=+k,j=i+(cmd==='action-up'?-1:1)
    if(cmd==='action-del')x.splice(i,1);else if(j>=0&&j<x.length)[x[i],x[j]]=[x[j],x[i]];removeEvents(p,[])})
 case 'split-event':return change('拆开事件',p=>{const i=p.events.findIndex(a=>a.id===e.id);p.events.splice(i,1,...e.actions.map((a,j)=>({...e,id:Z.uid('event'),name:e.name+' · '+(j+1),actions:[a],order:(e.order||0)+j})))})
 case 'save-macro':{
  if(!e)return
  const name=await textPrompt('保存为自定义事件','名称',e.name)
  if(name)change('保存自定义事件',p=>{const clips=p.clips.filter(c=>e.actions.some(a=>a.clipId===c.id));p.macros.push({id:Z.uid('preset'),name,actions:Z.clone(e.actions),clips:Z.clone(clips)})})
  return
 }
 case 'macros':return macroMenu()
 case 'drop-macro':return change('移除预设',p=>p.macros=p.macros.filter(a=>a.id!==k))
 case 'play':if(U.preview){U.saveSeq++;U.preview=false;playButton();return}return play()
 case 'home':U.clock.pause();return jump(0)
 case 'prev':case 'next':return stepFrame(cmd==='prev'?-1:1)
 case 'loop':{
  if(U.loop){U.loop=null;U.clock.loop=null;drawTimeline(true);return}
  const q=await modal('区间循环',row('入点',field('start',fmt(U.inPoint||0)))+row('出点',field('end',fmt(P().duration)))+'<small>也可以直接在时间标尺上拖出循环范围。</small>','启用循环')
  if(!q)return
  const x=Z.ms(q.start),y=Z.ms(q.end)
  if(y-x<50||y>P().duration)throw Error('区间无效')
  U.loop=[x,y];U.clock.loop=U.loop;jump(x);drawTimeline(true);return
 }
 case 'snap':U.snap=!U.snap;drawTimeline(true);return
 case 'time-out':case 'time-in':case 'time-fit':return timelineZoom(cmd==='time-fit'?0:U.px*(cmd==='time-out'?.75:1.33))
 case 'track-menu':return popup(anchor,[['shift','平移选择','arrow'],['duplicate','复制选择','copy'],['disable','禁用 / 启用','eye'],['delete','移除选择','trash'],['loop','区间循环','loop'],['preflight','检查工程','inspect']])
 case 'shift':{
   if(!e&&!c)throw Error('按住 Ctrl 选择时间轴中的片段或事件')
   const v=await modal('批量平移',row('毫秒',numberField('ms',500,-3600000,3600000))+'<small>负值向前移动，正值向后移动。</small>','平移')
   if(v)change('批量平移',p=>shiftSelected(p,v.ms));return
 }
 case 'disable':if(!e&&!c)return
  return change('切换启用',p=>{for(const item of [...p.events,...p.clips])if(U.evs.includes(item.id)||U.clips.includes(item.id))item.enabled=item.enabled===false})
 case 'mute':case 'solo':return change('设置轨道',p=>{const track=p.tracks.find(t=>t.id===k);track[cmd]=!track[cmd]})
 case 'gain':{
  const track=P().tracks.find(t=>t.id===k),q=await modal('轨道音量 · '+track.name,row('音量倍数',numberField('gain',track.gain,0,6,.05)))
  if(q)change('轨道音量',p=>p.tracks.find(x=>x.id===k).gain=q.gain);return
 }
 case 'clip-fit':return change('修正出点',p=>p.clips.find(x=>x.id===c.id).outMs=asset(c.assetId).duration)
 case 'cross':{
   const prev=P().clips.filter(x=>x.track===c.track&&x.atMs<c.atMs).sort((a,b)=>b.atMs-a.atMs)[0]
   if(!prev)throw Error('同轨道需要一段排在前面的声音')
   const max=Math.min(Z.span(c),Z.span(prev))
   const v=await modal('与上一段交叉淡化',row('重叠 ms',numberField('ms',Math.min(500,max),1,max)))
   if(v)change('交叉淡化',p=>{p.clips.find(x=>x.id===prev.id).fadeOut=v.ms;p.clips.find(x=>x.id===c.id).fadeIn=v.ms;shiftClip(p,c.id,prev.atMs+Z.span(prev)-v.ms)})
   return
 }
 case 'api-settings':return apiSettings()
 case 'bridge':U.connected=await desktop.connect(!U.connected);leftPanel();toast(U.connected?'已开启本机 MCP 连接 · 切换工程或退出时关闭':'外部连接已关闭');return
 case 'ask':return runAssistant()
 case 'review':return review()
 case 'agent-example':U.prompt='读当前页，在第 5 秒揭示门诊 02，换成天蓝色睁眼笑脸 face-06 并播放配套声音。第 8 秒让它转入病房 '+(ref('p1.ward.c07')?'07':'03')+'，保留门诊去向。预览第 4 到第 10 秒。';leftPanel();return
 }
}
