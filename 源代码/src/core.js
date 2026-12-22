/* Deterministic project interpreter, shared by the editor, export worker and offline player. */
'use strict';
(function (host) {
const clone=x=>x===undefined?x:JSON.parse(JSON.stringify(x))
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const uid=(tag='id')=>tag+'-'+(globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)).slice(0,12)
const num=(n,l=2)=>String(n).padStart(l,'0')
const time=t=>num(Math.floor(t/60000))+':'+num(Math.floor(t/1000)%60)+'.'+num(Math.floor(t%1000),3)
function ms(s){
 if(typeof s==='number')return Math.round(s)
 const a=String(s).trim().replace('：',':').split(':')
 if(!a.length||a.length>3||a.some(x=>!/^\d+(?:\.\d+)?$/.test(x)))throw Error('请填写秒数或分:秒.毫秒')
 return Math.round(a.reduce((n,x)=>n*60+(+x),0)*1000)
}
const ordered=p=>p.events.map((e,i)=>({...e,_i:i})).filter(e=>e.enabled!==false).sort((a,b)=>a.atMs-b.atMs||(a.order||0)-(b.order||0)||a._i-b._i)
const getPage=(p,id)=>p.pages.find(g=>g.id===id)
function index(p){
 const refs=new Map()
 for(const page of p.pages){
   refs.set(page.id,{o:page,page})
   for(const o of page.objects){
     refs.set(o.id,{o,page})
     if(o.type==='grid')for(const c of o.cells)refs.set(c.id,{o:c,parent:o,page})
   }
 }
 return refs
}
const desc=r=>!r?'未找到':r.parent?r.parent.name+' '+r.o.no:r.o.name||r.o.id
const getRefs=e=>e.actions.flatMap(a=>[a.target,a.to,a.from,a.group,a.clipId,a.assetId,a.patch?.iconId,a.patch?.imageId,...(a.inherit||[]).flatMap(m=>[m.from,m.to])]).filter(Boolean)
const spd=c=>c.speed??1
const span=c=>Math.max(0,Math.round((c.outMs-c.inMs)/spd(c)))
function assets(p){
 const ids=new Set()
 const add=x=>{if(x && typeof x==='string')ids.add(x)}
 function visit(x){
  if(!x||typeof x!=='object')return
  for(const [k,v] of Object.entries(x)){
   if(['assetId','imageId','iconId','backgroundId','audioId'].includes(k))add(v)
   else if(k==='items'&&Array.isArray(v))v.forEach(item=>add(typeof item==='string'?item:item.iconId))
   else if(k==='extraAssets')v.forEach(add)
   else visit(v)
  }
 }
 visit(p.pages);visit(p.events);visit(p.canvas);visit(p.clips);visit(p.macros);visit(p.pairs)
 return [...ids]
}
function merge(target,patch,progress=1,base=target){
 for(const [k,v] of Object.entries(patch)){
   if(['__proto__','constructor','prototype','type','id','objects','cells'].includes(k))continue
   if(progress<1&&typeof v==='number'){
    const start=base[k]??(['scale','opacity','mask'].includes(k)?1:0)
    target[k]=start+(v-start)*progress
   }else target[k]=clone(v)
 }
}
const contentKeys=['label','iconId','tag','score','destination','fill','ink','focus','revealed','state','iconMode','iconAt','note','link']
function copyContent(obj){
 const x={}
 for(const k of contentKeys)if(obj[k]!==undefined)x[k]=obj[k]
 return x
}
function resetCell(c){
 for(const k of contentKeys)delete c[k]
 c.revealed=false
}
const soundOps=['playClip','stopClip','pauseClip','resumeClip','fadeClip']
const ops=['setText','setClock','setImage','setBackground','patch','show','hide','goPage','setCell','resetCell','focus','transfer','setCounter','count','log','notice','animate',...soundOps]
function applyAction(state,e,a,t){
 const op=a.op,id=a.target,ref=state.refs.get(id),o=ref?.o,at=e.atMs+(a.offsetMs||0),elapsed=t-at
 if(elapsed<0||soundOps.includes(op))return
 const life=a.holdMs??e.holdMs??0
 if(life>0&&elapsed>=life)return
 const d=a.durationMs??e.durationMs??0
 let progress=d?clamp(elapsed/d,0,1):1
 if(a.ease==='smooth')progress=progress*progress*(3-2*progress)
 if(op==='goPage'){
   const page=getPage(state,id)
   if(!page)return
   const saved=(a.inherit||[]).map(m=>[m.to,copyContent(state.refs.get(m.from)?.o||{})])
   if(a.reset!==false&&state.pageId!==id){
      const j=state.pages.indexOf(page)
      state.pages[j]=clone(state.source.pages[j]);state.refs=index(state)
   }
   state.pageId=id
   for(const [k,v] of saved){const r=state.refs.get(k);if(r){resetCell(r.o);merge(r.o,v)}}
   return
 }
 if(!o)return
 switch(op){
  case 'setText':case 'setClock':o.text=String(a.value??'');break
  case 'setImage':o.imageId=a.assetId;o.iconAt=at;break
  case 'setBackground':o.backgroundId=a.assetId||'';o.iconAt=at;if(a.fill)o.fill=a.fill;break
  case 'show':case 'hide':o.hidden=op==='hide';break
  case 'patch':case 'animate':
    if(a.fromPatch)merge(o,a.fromPatch)
    merge(o,a.patch||{},progress)
    if(a.patch?.iconId||a.patch?.imageId)o.iconAt=at
    break
  case 'setCell':
    o.revealed=true;merge(o,a.patch||{})
    if(a.patch?.iconId)o.iconAt=at
    break
  case 'resetCell':resetCell(o);break
  case 'focus':
    if(a.exclusive!=='none'){
     const groups=a.exclusive==='page'?ref.page.objects.filter(s=>s.type==='grid'):[ref.parent]
     for(const g of groups)for(const c of g?.cells||[])c.focus=false
    }
    o.focus=a.on!==false;break
  case 'transfer':{
    const dest=state.refs.get(a.to)
    if(!dest)break
    const to=dest.o
    resetCell(to)
    merge(to,copyContent(o));merge(to,a.patch||{})
    to.revealed=true;to.focus=a.focus!==false;to.destination='';to.link=''
    if(!a.keepIcon)resetCell(o)
    o.focus=false;o.revealed=true;o.link=to.id
    o.destination=a.value||('已转'+dest.parent.name+'\n'+to.no+(dest.parent.suffix||''))
    o.fill=a.fromFill||'#e7f1f2';o.ink='#243f49'
    break
  }
  case 'setCounter':o.mode='manual';o.value=a.value;break
  case 'count':o.mode='auto';o.group=a.group;o.filter=a.filter||'';break
  case 'log':o.text=(o.text?o.text+'\n':'')+a.value;break
  case 'notice':o.text=a.value;o.hidden=false;break
 }
}
function evaluate(p,t){
 const state={source:p,pages:clone(p.pages),pageId:p.startPage||p.pages[0].id,canvas:p.canvas,t}
 state.refs=index(state)
 const queue=[]
 for(const e of ordered(p)){
   if(e.atMs>t)break
   for(const a of e.actions)if(!soundOps.includes(a.op))queue.push({a,e,at:e.atMs+(a.offsetMs||0)})
 }
 queue.sort((x,y)=>x.at-y.at)
 for(const q of queue)applyAction(state,q.e,q.a,t)
 state.page=getPage(state,state.pageId)||state.pages[0]
 for(const o of state.page.objects){
   if(o.mode==='auto'){
    const cells=state.refs.get(o.group||o.id)?.o.cells||[]
    o.value=cells.filter(c=>o.filter?c.state===o.filter:c.revealed&&!c.destination).length
   }
 }
 return state
}
function audioPlan(p){
 const events=ordered(p), plan=[], all=new Map(p.clips.map(c=>[c.id,c]))
 const triggered=new Set(p.events.flatMap(e=>e.actions.filter(a=>a.op==='playClip').map(a=>a.clipId)))
 const q=p.clips.filter(c=>!triggered.has(c.id)&&!c.trigger).map(c=>({at:c.atMs,op:'playClip',clipId:c.id}))
 for(const e of events)for(const a of e.actions){
  if(soundOps.includes(a.op)||a.op==='goPage')q.push({...a,at:e.atMs+(a.offsetMs||0)})
 }
 q.sort((a,b)=>a.at-b.at)
 const playing=new Map(),paused=new Map()
 const solo=p.tracks.some(t=>t.solo)
 function play(c,at,cursor=0){
   const track=p.tracks.find(t=>t.id===c.track)
   if(!track||track.mute||(solo&&!track.solo)||c.enabled===false)return
   const length=Math.min(p.duration-at,span(c)-cursor)
   if(length<=0)return
   const part={id:c.id,assetId:c.assetId,track:c.track,atMs:at,inMs:c.inMs,outMs:c.outMs,cursor,length,speed:spd(c),pitch:c.pitch||0,gain:(c.gain??1)*(track.gain??1),fadeIn:c.fadeIn||0,fadeOut:c.fadeOut||0,full:span(c),pageBound:c.pageBound||false}
   plan.push(part);playing.set(c.id,part);paused.delete(c.id)
 }
 for(const a of q){
   const at=a.at, key=a.clipId||a.target
   if(a.op==='playClip'){
    const c=all.get(key)
    if(c)play(c,at)
   }else if(a.op==='resumeClip'){
    if(paused.has(key))play(all.get(key),at,paused.get(key))
   }else {
    for(const [id,r] of playing){
     if(a.op==='goPage'?!(a.stopMusic&&r.track==='music'||r.pageBound):(id!==key&&r.track!==key))continue
     if(at<r.atMs+r.length){
       if(a.op==='pauseClip')paused.set(id,r.cursor+at-r.atMs)
       const fade=a.op==='fadeClip'?Math.min(a.durationMs||500,r.length-(at-r.atMs)):0
       r.length=at-r.atMs+fade
       if(fade)r.stopFade=fade
     }
     playing.delete(id)
    }
    if(['stopClip','fadeClip','goPage'].includes(a.op)){
      for(const id of paused.keys()){
        const c=all.get(id)
        if(a.op==='goPage'?a.stopMusic&&c.track==='music'||c.pageBound:id===key||c.track===key)paused.delete(id)
      }
    }
   }
 }
 return plan.filter(r=>r.length>0)
}
function gridBox(o,index){
 const row=Math.floor(index/o.cols),col=index%o.cols,rows=Math.max(o.rows||1,Math.ceil(o.cells.length/o.cols))
 const gap=o.gap||0,top=o.header??28
 const w=(o.w-(o.cols-1)*gap)/o.cols,h=(o.h-top-(rows-1)*gap)/rows
 const c=o.cells[index]
 return {x:o.x+col*(w+gap)+(c.dx||0),y:o.y+top+row*(h+gap)+(c.dy||0),w,h}
}
const atFrame=(n,fps)=>n*1000/fps
function inspect(p,t){
 const s=evaluate(p,t)
 return {atMs:t,page:s.page.id,pageName:s.page.name,focus:s.page.objects.flatMap(o=>(o.cells||[]).filter(c=>c.focus).map(c=>c.id)),active:audioPlan(p).filter(c=>t>=c.atMs&&t<c.atMs+c.length).map(c=>({id:c.id,sourceMs:c.inMs+(c.cursor+t-c.atMs)*c.speed}))}
}
const Z={clone,clamp,uid,num,time,ms,ordered,getPage,index,desc,getRefs,span,assets,merge,resetCell,copyContent,soundOps,ops,evaluate,audioPlan,gridBox,atFrame,inspect}
host.Z=Z
if(typeof module!=='undefined')module.exports=Z
})(globalThis)
