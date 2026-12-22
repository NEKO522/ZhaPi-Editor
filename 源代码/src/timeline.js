'use strict'
const lanes=[['page','页面','page','#af98e8'],['text','文案','text','#6eb6f0'],['cell','格子','grid','#63d8bb'],['image','图像','image','#e39a81'],['music','音乐','music','#79b6ee'],['sfx','音效','wave','#74d7a5'],['voice','人声','pin','#dca5dd']]
const audioLanes=['music','sfx','voice']
const eventTracks=lanes.slice(0,4).map(([k,l])=>[k,l])
const trackW=145
const snapped=(ms,exclude=[],alt=false)=>{
 const v=Z.clamp(Math.round(ms),0,P().duration-1)
 if(!U.snap||alt)return v
 let best=Math.round(Math.round(v*P().fps/1000)*1000/P().fps)
 const a=[0,...P().events.filter(e=>!exclude.includes(e.id)).map(e=>e.atMs),...P().clips.filter(e=>!exclude.includes(e.id)).flatMap(c=>[c.atMs,c.atMs+Z.span(c)])]
 let d=7/U.px
 for(const t of a)if(Math.abs(v-t)<d){d=Math.abs(v-t);best=t}
 return Z.clamp(best,0,P().duration-1)
}
function laneOf(e){
 if(e.manualTrack)return e.track
 if(e.track&&eventTracks.some(([k])=>e.track===k)&&e.track!=='cell')return e.track
 if(e.actions.some(a=>a.op==='goPage'))return 'page'
 if(e.actions.some(a=>['focus','setCell','transfer','resetCell','count'].includes(a.op)))return 'cell'
 if(e.actions.some(a=>['setText','setClock','log','notice'].includes(a.op)))return 'text'
 return e.track||'image'
}
// 页面覆盖区间和组内文案只做索引，点击定位原事件，不创建第二条事件。
function linkedLanes(p,key,px){
 const lines=[],events=Z.ordered(p)
 if(key==='page')lines.push({at:0,label:Z.getPage(p,p.startPage)?.name||'起始页'})
 if(key==='text'){
    const clock=p.pages[0].objects.find(o=>o.type==='clock')
    if(clock)lines.push({at:0,label:clock.text})
 }
 for(const e of events){
   const primary=laneOf(e)===key
   let cue
   if(key==='page'){
     const a=e.actions.find(a=>a.op==='goPage')
     if(a)cue={at:e.atMs+(a.offsetMs||0),label:Z.getPage(p,a.target)?.name,id:e.id}
   }else{
     const a=e.actions.find(a=>a.op==='setClock'||a.op==='setText'&&ref(a.target)?.o.type==='clock')||
       e.actions.find(a=>['setText','log','notice'].includes(a.op)||a.patch?.text)
     if(a)cue={at:e.atMs+(a.offsetMs||0),label:a.value||a.patch?.text||e.name,id:e.id}
   }
   if(primary&&!cue)cue={at:e.atMs,label:e.name,id:e.id}
   if(cue)lines.push({...cue,primary})
 }
 lines.sort((a,b)=>a.at-b.at)
 return lines.map((v,i)=>{
    const w=((lines[i+1]?.at??p.duration)-v.at)*px-3
    if(w<14||!v.label||v.primary)return ''
    return `<button type="button" class="lane-index" data-cmd="${v.id?'event:'+v.id:'home'}" style="left:${px*v.at}px;width:${w}px" title="${esc(fmt(v.at)+'　'+v.label)}"><span class="ellipsis">${esc(v.label)}</span></button>`
 }).join('')
}
function drawTimeline(keep=false){
 const p=P(),root=$('#timeline'),left=keep?root.scrollLeft:0,top=keep?root.scrollTop:0
 const auto=Math.max(220,root.clientWidth-trackW-35)/p.duration
 U.px=Math.max(auto,U.scale||0)
 const w=Math.ceil(U.px*p.duration)+24,px=U.px
 $('#transport').innerHTML=`<span class="dock" data-dock="bottom" title="拖动浮出或点击切换停靠">${icon('grip')}</span>${btn('home','','start','回到片头','tiny')}${btn('prev','','back','上一帧 ←','tiny')}${btn('play','','play','播放或暂停 空格','round-play')}${btn('next','','right','下一帧 →','tiny')}${btn('loop','','loop','设置区间循环 I / O',U.loop?'on':'subtle')}<input id="now" aria-label="播放头时间码" class="mono" value="${fmt(U.clock.time)}" title="输入分:秒.毫秒或秒数"><span class="mono muted">/　${fmt(p.duration)}</span><i class="vline"></i>
 ${btn('add-event','添加事件','key','在播放头处添加事件 E','soft')}
 ${btn('macros','事件预设','down','套用自定义动作组','subtle reverse')}${btn('track-menu','','more','时间轴操作','subtle')}
 <span class="push"></span>${btn('snap','','magnet','时间吸附，按 Alt 临时关闭',U.snap?'text-on':'subtle')}<i class="vline"></i>${btn('time-out','','minus','缩小时间轴','tiny')}<input type="range" min="0" max="100" value="${U.scale?Math.max(0,Math.min(100,100*Math.log(U.px/auto)/Math.log(Math.max(2,1/auto)))):0}" id="timeZoom" aria-label="时间轴比例">${btn('time-in','','plus','放大时间轴','tiny')}${btn('time-fit','','expand','显示完整时间轴','tiny subtle')}`
 const tick=[10,20,40,50,100,200,250,500,1000,2000,5000,10000,15000,30000,60000,120000,300000,600000].find(n=>n*px>=58)||600000
 let ruler=''
 for(let t=0;t<=p.duration;t+=tick){
  ruler+=`<i style="left:${t*px}px"><span>${t>=60000?fmt(t).slice(0,5):t/1000+'s'}</span></i>`
 }
 let html=`<div class="lane ruler"><div class="trackhead">时间轴 <span class="push"></span><small>${p.fps} fps</small></div><div id="ruler" class="bed" style="width:${w}px;--step:${px*tick/5}px">${ruler}</div></div>`
 let tiers=0
 for(const [key,label,ic,col] of lanes){
  let inner=key==='text'||key==='page'?linkedLanes(p,key,px):'',rowCount=1
  const a=p.tracks.find(o=>o.id===key)
  const arr=(a?p.clips:p.events).filter(e=>a?e.track===key:laneOf(e)===key).sort((x,y)=>x.atMs-y.atMs||(x.order||0)-(y.order||0))
  const ends=[]
  const indices=key==='text'||key==='page'?Z.ordered(p).filter(e=>e.actions.some(a=>key==='text'?['setText','setClock','notice','log'].includes(a.op):a.op==='goPage')).map(e=>e.atMs):[]
  for(const [i,e] of arr.entries()){
    const next=Math.min(arr.slice(i+1).find(item=>item.atMs>e.atMs)?.atMs??p.duration,indices.find(t=>t>e.atMs)??p.duration)
    const length=a?Z.span(e):e.holdMs||Math.max(0,...e.actions.map(x=>x.holdMs||x.durationMs||0))||Math.min(next-e.atMs,3100)
    const x=px*e.atMs,bw=Math.max(10,px*length-(a?1:4))
    let tier=ends.findIndex(v=>v<=x+1);if(tier<0)tier=ends.length
    ends[tier]=x+bw;rowCount=Math.max(rowCount,tier+1)
    const v=a?asset(e.assetId):null
    const name=a?v?.name||'缺失音频':e.name
    inner+=`<div class="segment ${a?'audio':'event'} ${e.enabled===false||a?.mute?'disabled':''}" data-${a?'clip':'event'}="${e.id}" title="${esc(name)}　${fmt(e.atMs)}" style="left:${x}px;width:${bw}px;top:calc(${tier} * var(--lane) + 3px)">${a?`<canvas data-wave="${e.id}"></canvas><i class="trim l"></i><i class="trim r"></i>`:icon('diamond',10)}<span>${esc(name)}</span></div>`
  }
  const mute=a?btn('mute:'+key,'',a.mute?'mute':'volume','静音','tiny '+(a.mute?'on':'subtle'))+btn('solo:'+key,'S','','独听','tiny '+(a.solo?'on':'subtle'))+btn('gain:'+key,'','adjust','轨道增益','tiny subtle'):''
  tiers+=rowCount
  html+=`<div class="lane" style="--lane-color:${col};height:calc(var(--lane) * ${rowCount})"><div class="trackhead">${icon(ic,14)}<span>${label}</span><span class="push"></span>${mute}</div><div class="bed" data-lane="${key}" style="width:${w}px">${inner}</div></div>`
 }
 root.innerHTML=`<div id="tracks" style="width:${w+trackW}px;--tw:${trackW}px">${html}<div id="rangeMark" hidden></div><div id="head"><i></i></div></div>`
 root.style.setProperty('--lane',Z.clamp(Math.floor((root.clientHeight-24)/tiers),22,36)+'px')
 root.scrollLeft=left;root.scrollTop=top
 $$('canvas[data-wave]',root).forEach(c=>{
  const cl=p.clips.find(x=>x.id===c.dataset.wave),a=asset(cl.assetId)
  if(!a?.peaks?.length)return
  c.width=Math.min(3000,Math.round(Math.max(2,c.clientWidth)));c.height=32
  const g=c.getContext('2d');g.fillStyle=getComputedStyle(c).getPropertyValue('--lane-color')
  for(let x=0;x<c.width;x+=2){
   const idx=Math.floor((cl.inMs+(cl.outMs-cl.inMs)*x/c.width)*a.peaks.length/a.duration)
   const h=Math.max(1,Math.min(31,(a.peaks[idx]||0)*cl.gain*49))
   g.fillRect(x,16-h/2,1.3,h)
  }
 })
 tickUI(U.clock.time);highlightTracks();playButton()
}
function playButton(){
 const b=$('[data-cmd=play]')
 if(!b)return
 b.innerHTML=U.preview?'…':icon(U.clock?.playing?'pause':'play',16)
 if(!U.clock?.playing&&U.state)drawOverlay()
}
function highlightTracks(){
 for(const item of $$('.segment'))item.classList.toggle('sel',U.evs.includes(item.dataset.event)||U.clips.includes(item.dataset.clip))
}
function tickUI(t){
 const b=$('#now')
 if(!b)return
 if(document.activeElement!==b)b.value=fmt(t)
 const root=$('#timeline'),left=t*U.px+trackW
 $('#head').style.left=left+'px'
 if(U.clock.playing&&(left-root.scrollLeft>root.clientWidth-8||left-root.scrollLeft<trackW))root.scrollLeft=Math.max(0,left-trackW-30)
 const r=$('#rangeMark'),s=U.rangeDrag||U.loop
 r.hidden=!s
 if(s){r.style.left=trackW+s[0]*U.px+'px';r.style.width=(s[1]-s[0])*U.px+'px'}
}
function timelineZoom(scale,center=U.clock.time){
 const root=$('#timeline'),x=center*U.px-root.scrollLeft
 U.scale=Z.clamp(scale,0,1.5)
 drawTimeline(true)
 root.scrollLeft=center*U.px-x
}
function stepFrame(direction){
 U.clock.pause()
 const fps=P().fps
 let f=U.clock.time*fps/1000
 const near=Math.round(f)
 if(Math.abs(f-near)<.032)f=near
 f=(direction>0?Math.floor(f)+1:Math.ceil(f)-1)
 jump(Math.min(P().duration,Math.ceil(f*1000/fps)))
}
function shiftSelected(p,ms,newTrack){
 for(const e of p.events)if(U.evs.includes(e.id)){
   shiftEvent(p,e,Z.clamp(e.atMs+ms,0,p.duration-1))
   if(newTrack&&!audioLanes.includes(newTrack)){e.track=newTrack;e.manualTrack=true}
 }
 for(const c of p.clips)if(U.clips.includes(c.id)){
   shiftClip(p,c.id,Z.clamp(c.atMs+ms,0,p.duration-1))
   if(newTrack&&audioLanes.includes(newTrack))c.track=newTrack
 }
}
function bindTimeline(){
 const root=$('#timeline')
 const xval=e=>Z.clamp(Math.round((e.clientX-$('#tracks').getBoundingClientRect().left-trackW)/U.px),0,P().duration)
 root.addEventListener('wheel',e=>{
   if(e.ctrlKey){e.preventDefault();timelineZoom(U.px*(e.deltaY>0?.8:1.22),xval(e))}
 },{passive:false})
 root.oncontextmenu=e=>{
  const el=e.target.closest('.segment')
  if(!el)return
  e.preventDefault()
  if(!el.classList.contains('sel'))el.dataset.clip?chooseClip(el.dataset.clip):chooseEvent(el.dataset.event)
  popup({x:e.clientX,y:e.clientY},[['duplicate','复制','copy','Ctrl+D'],['shift','批量平移','arrow'],['disable','启用 / 禁用','eye'],...(el.dataset.event?[['save-macro','保存为事件预设','save']]:[]),['delete','删除','trash','Del']])
 }
 root.onpointerdown=e=>{
  if(e.button!==0||e.target.closest('button,.trackhead'))return
  const el=e.target.closest('.segment'),startX=e.clientX
  if(!e.target.closest('.bed'))return
  U.clock.pause()
  let moved=false,last=0,lane='',delta=0,guide
  const start=xval(e),ruler=e.target.closest('#ruler')
  const id=el?.dataset.clip||el?.dataset.event,modifier=e.shiftKey||e.ctrlKey
  let initial,trim=e.target.closest('.trim'),changed
  if(el){
    if(modifier||!el.classList.contains('sel'))el.dataset.clip?chooseClip(id,modifier,false):chooseEvent(id,modifier,false)
    if(modifier)return
    initial=(el.dataset.clip?P().clips:P().events).find(x=>x.id===id)
  }else if(!ruler&&!e.shiftKey){clearFocus();jump(start);highlightTracks()}
  function move(v){
    if(!moved&&Math.abs(v.clientX-startX)<3)return
    moved=true
    if(el){
     delta=Math.round((v.clientX-startX)/U.px)
     lane=document.elementFromPoint(v.clientX,v.clientY)?.closest('[data-lane]')?.dataset.lane||''
     if(trim){
       const left=trim.classList.contains('l')
       const dur=asset(initial.assetId)?.duration||initial.outMs
       const sample=Math.round(delta*initial.speed)
       if(left){
         const entry=Math.round(Z.clamp(initial.inMs+sample,Math.max(0,initial.inMs-initial.atMs*initial.speed),initial.outMs-1))
         changed={inMs:entry,atMs:initial.atMs+Math.round((entry-initial.inMs)/initial.speed)}
       }else changed={outMs:Z.clamp(initial.outMs+sample,initial.inMs+1,dur)}
       const temp={...initial,...changed}
       el.style.left=temp.atMs*U.px+'px';el.style.width=Math.max(8,Z.span(temp)*U.px)+'px'
     }else {
       delta=snapped(initial.atMs+delta,[...U.clips,...U.evs],v.altKey)-initial.atMs
       for(const k of $$('.segment.sel'))k.style.transform='translateX('+delta*U.px+'px)'
       const guideAt=initial.atMs+delta
       $('#now').value=fmt(guideAt)
       for(const b of $$('.bed[data-lane]'))b.classList.toggle('hover',b.dataset.lane===lane)
     }
    }else if(ruler||e.shiftKey){
      const t=xval(v);U.rangeDrag=[Math.min(t,start),Math.max(t,start)]
      tickUI(U.clock.time)
    }else jump(xval(v),false)
  }
  function up(v){
    window.removeEventListener('pointermove',move)
    settle(()=>{
      if(el){
       if(!moved)return jump(initial.atMs)
       if(changed)change('裁切声音',p=>{
         const c=p.clips.find(c=>c.id===id)
         Object.assign(c,changed);if(changed.atMs!=null)shiftClip(p,c.id,changed.atMs)
       })
       else change('平移时间轴',p=>shiftSelected(p,delta,lane))
       drawTimeline(true)
      }else if(U.rangeDrag){
        if(U.rangeDrag[1]-U.rangeDrag[0]>=50)U.loop=U.rangeDrag
        U.rangeDrag=null;jump(U.loop?.[0]??start);drawTimeline(true)
      }else jump(xval(v))
    })
  }
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',up,{once:true})
 }
 root.ondragover=e=>e.preventDefault()
 root.ondrop=e=>{
  e.preventDefault()
  const a=asset(e.dataTransfer.getData('application/x-zhapi')),lane=e.target.closest('[data-lane]')?.dataset.lane
  if(!a)return
  jump(xval(e))
  if(audioLanes.includes(lane))settle(()=>audioOnly(a.kind==='audio'?a.id:paired(a.id),lane))
  else if(a.kind==='image')settle(()=>assignAsset(a.id))
 }
 $('#transport').addEventListener('change',e=>{
   if(e.target.id==='now')settle(()=>jump(Z.ms(e.target.value)))
   if(e.target.id==='timeZoom'){
    const auto=Math.max(220,root.clientWidth-trackW-35)/P().duration
    timelineZoom(auto*Math.pow(Math.max(2,1/auto),+e.target.value/100))
   }
 })
}
