'use strict'
const opNames={setText:'替换文案',setClock:'设置剧情时间',setImage:'更换插图',setBackground:'切换背景',patch:'设置属性',show:'显示对象',hide:'隐藏对象',goPage:'切换页面',setCell:'揭示或更新格子',resetCell:'重置格子',focus:'切换焦点',transfer:'转移格子',setCounter:'填写计数',count:'汇总格子',log:'追加日志',notice:'限时通知',animate:'移动与动画',playClip:'播放声音',stopClip:'停止声音',pauseClip:'暂停声音',resumeClip:'继续声音',fadeClip:'淡出声音'}
function targetOptions(op,pgOnly=false){
 const p=P(),result=[]
 if(Z.soundOps.includes(op))return p.clips.map(c=>[c.id,fmt(c.atMs)+' '+(asset(c.assetId)?.name||c.id)])
 for(const {o,page,parent} of Z.index(p).values()){
   if(pgOnly&&page.id!==currentPage().id)continue
   if(['goPage','setBackground'].includes(op)){if(o===page)result.push([o.id,page.name]);continue}
   if(o===page)continue
   if(['setCell','resetCell','focus','transfer'].includes(op)&&!parent)continue
   if(['setCounter','count'].includes(op)&&!['counter','grid'].includes(o.type))continue
   if(op==='setClock'&&o.type!=='clock'&&o.type!=='text')continue
   if(op==='notice'&&o.type!=='notice')continue
   if(['log','setText'].includes(op)&&o.text==null)continue
   if(op==='setImage'&&o.type!=='image')continue
   if(op==='group'&&!o.cells)continue
   result.push([o.id,page.name+' / '+Z.desc({o,parent})])
 }
 return result
}
function eventPanel(){
 const e=currentEvent(),all=P().events.slice().sort((a,b)=>a.atMs-b.atMs||a.order-b.order)
 const here=all.filter(v=>v.atMs===tNow())
 const list=rows=>rows.map(x=>`<div class="event-item ${x.id===U.eventId?'selected':''}" data-cmd="event:${x.id}">${icon('diamond',13)}<small>${fmt(x.atMs)}</small><span class="ellipsis push">${esc(x.name)}</span>${x.enabled===false?'停':x.actions.length}</div>`).join('')
 let out=`<div class="pane-title">${pair(btn('add-event','新建事件','key','','primary'),btn('macros','事件预设','magic','','soft'))}${U.evs.length>1?pair(btn('shift','平移 '+U.evs.length+' 项','','','soft'),btn('disable','启用 / 禁用','','','soft')):''}</div>`
 if(!e)return out+section('此刻变化 · '+fmt(tNow()),here.length?list(here):'<div class="muted">此刻没有事件</div>')+section('全部事件 · '+all.length,list(all)||'<div class="muted">在播放头处添加第一个事件</div>')
 out+=section('事件',row('名称',field('ev.name',e.name))+row('作品时间',field('ev.time',fmt(e.atMs),'text','class="mono"'))+
  row('轨道',selectField('ev.track',laneOf(e),eventTracks))+pair(row('顺序',numberField('ev.order',e.order,-9999)),row('保留 ms',numberField('ev.holdMs',e.holdMs||0,0,3600000)))+
  pair(check('ev.enabled',e.enabled!==false,'启用'),btn('shift','平移…','arrow','','soft'))+
  pair(btn('duplicate','复制','copy','','soft'),btn('delete','删除','trash','','soft'))+
  btn('save-macro','保存为自定义事件','save','','soft'))
 const steps=e.actions.map((a,i)=>{
   const who=Z.soundOps.includes(a.op)?asset(P().clips.find(c=>c.id===a.clipId)?.assetId)?.name:Z.desc(ref(a.target))
   const det=a.op==='transfer'?(' → '+Z.desc(ref(a.to))):a.value??a.patch?.text??a.patch?.label??a.patch?.iconId??(a.durationMs?a.durationMs+' ms':'')
   return `<div class="action-card"><div class="row"><strong class="push">${i+1} · ${esc(opNames[a.op])}</strong>${btn('action-up:'+i,'','up','上移','tiny subtle',i?'':'disabled')}${btn('action-down:'+i,'','down','下移','tiny subtle',i===e.actions.length-1?'disabled':'')}${btn('action-edit:'+i,'','pencil','编辑','tiny')}${btn('action-del:'+i,'','close','移除动作','tiny subtle')}</div><div class="title">${esc(who)}　${esc(String(det).slice(0,72))}</div></div>`
 }).join('')
 return out+section('依次执行 · '+e.actions.length,steps+btn('action-add','添加动作','plus','','soft'),btn('split-event','拆开','','拆为独立事件','tiny soft'))+section('同刻事件',list(all.filter(q=>q.atMs===e.atMs)))+section('全部事件',list(all),'',false)
}
function clipPanel(c){
 const a=asset(c.assetId)
 const m=(k,v,min=0,max=3600000,step=1)=>numberField('clip.'+k,v,min,max,step)
 return `<div class="pane-title"><div class="row">${icon('music')}<strong class="push ellipsis">${esc(a?.name||c.id)}</strong>${btn('listen:'+c.assetId,'','volume','原声试听','tiny')}</div><small>原声 ${fmt(a?.duration||0)} · 作品中 ${fmt(Z.span(c))}</small></div>`+
 section('片段',row('音轨',selectField('clip.track',c.track,P().tracks.map(t=>[t.id,t.name])))+row('替换声音',selectField('clip.assetId',c.assetId,assetOptions('audio').slice(1)))+
 row('作品落点',field('clip.time',fmt(c.atMs),'text','class="mono"'))+row('源入点 ms',m('inMs',c.inMs))+row('源出点 ms',m('outMs',c.outMs))+
 (c.outMs>a?.duration?`<div class="hot">音源短 ${c.outMs-a.duration} ms</div>${btn('clip-fit','将出点改到原声结尾','','','soft')}`:'')+
 pair(row('速度',m('speed',c.speed,.25,4,.05)),row('半音',m('pitch',c.pitch,-24,24,.1)))+
 row('音量倍数',m('gain',c.gain,0,6,.01))+pair(row('淡入 ms',m('fadeIn',c.fadeIn)),row('淡出 ms',m('fadeOut',c.fadeOut)))+
 pair(check('clip.enabled',c.enabled!==false,'启用'),check('clip.pageBound',!!c.pageBound,'换页时停止'))+
 pair(btn('shift','批量平移','','','soft'),btn('cross','交叉淡化','','','soft'))+pair(btn('duplicate','复制','copy','','soft'),btn('delete','移除','trash','','soft')))+
 section('轨道控制',P().tracks.map(t=>row(t.name,`<div class="row">${numberField('gain.'+t.id,t.gain,0,6,.05)}${btn('mute:'+t.id,'',t.mute?'mute':'volume','静音',t.mute?'tiny on':'tiny')}${btn('solo:'+t.id,'S','','独听',t.solo?'tiny on':'tiny')}</div>`)).join(''))
}
function problemPanel(){
 const rows=U.errors.length?U.errors:(U.liveWarnings||[])
 return `<div class="pane-title">${btn('preflight','检查整个工程','inspect','','primary')}<div class="hint">检查资源、音频范围、引用、画布、文字和同刻冲突。</div></div>`+
 section('检查结果 · '+rows.length,rows.map((q,i)=>`<div class="issue ${q.level}" data-cmd="issue:${i}">${esc(q.msg)}<small>${fmt(q.at||0)} · ${esc(ref(q.id)?Z.desc(ref(q.id)):q.id)}</small></div>`).join('')||`<p class="accent">${U.checkedRevision===U.h.revision?'检查通过':'当前画面无警告'}</p>`)+
 section('素材定位',lib().filter(a=>a.missing).map(a=>btn('relink:'+a.id,'重新定位 '+a.name,'open','','soft')).join('')+btn('inputs','核对五个原片','file','','soft'))
}
async function preflight(show=true){
 const p=P(),problems=Z.validate(p,U.base)
 const r=U.r
 await r.prepare(p)
 const canvas=document.createElement('canvas')
 const times=new Set([0,p.duration-1])
 for(const e of Z.ordered(p)){
  times.add(e.atMs)
  for(const a of e.actions){
    const t=e.atMs+(a.offsetMs||0)
    times.add(t);times.add(t+(a.durationMs||e.durationMs||0));times.add(t+(a.holdMs||e.holdMs||0))
  }
 }
 const visited=new Set(),marks=new Set()
 for(const t of [...times].sort((a,b)=>a-b)){
  if(t>=p.duration)continue
  const s=Z.evaluate(p,t);visited.add(s.page.id)
  const warnings=r.paint(canvas,s,p.canvas.width,p.canvas.height)
  for(const w of warnings){const key=w.id+w.msg;if(!marks.has(key)){problems.push(w);marks.add(key)}}
 }
 for(const pg of p.pages){
   if(!visited.has(pg.id))problems.push({at:0,id:pg.id,level:'warn',msg:'此页没有换页事件，导出时不会出现'})
   for(const o of pg.objects){
     if((o.font||p.canvas.font)!=='NotoSC'){
       const f=o.font||p.canvas.font
       problems.push({at:0,id:o.id,level:'warn',msg:'系统字体 '+f+' 换机可能替代，建议改用内附字体'})
     }
   }
 }
 for(const id of U.missing)if(Z.assets(p).includes(id))problems.push({id,at:0,msg:'缺少素材 '+id,kind:'resource',level:'error'})
 U.errors=problems;U.checkedRevision=U.h.revision
 if(show){U.right='check';inspectPanel();if(!problems.length)toast('工程检查通过')}
 return problems
}
function gotoIssue(i){
 const w=(U.errors.length?U.errors:U.liveWarnings)[i]
 if(!w)return
 U.clock.pause();jump(w.at||0)
 const r=ref(w.id)
 if(r){
   if(currentPage().id!==r.page.id){U.page=r.page.id;paint(U.clock.time,true)}
   selectObject(r.o===r.page?'':w.id)
 }else if(P().clips.some(c=>c.id===w.id))chooseClip(w.id)
 else if(w.eventId||P().events.some(e=>e.id===w.id))chooseEvent(w.eventId||w.id)
}
