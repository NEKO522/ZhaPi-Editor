'use strict';
(function(Z){
const {clone,index,desc,uid,assertValid,time}=Z
function patch(obj,data){
 if(!data||Array.isArray(data)||typeof data!=='object'||!Object.keys(data).length)throw Error('缺少修改内容')
 for(const [k,v] of Object.entries(data)){
   const error=Z.validateProp(k,v)
   if(error)throw Error(error)
 }
 Z.merge(obj,data)
}
function actionData(a){
 if(!a||!Z.ops.includes(a.op))throw Error('动作无效')
 const b=clone(a)
 if(a.op==='setCell'){
   b.patch=b.patch||{}
   for(const k of ['iconId','label','score','state','tag','fill','destination','revealed','focus']){
     if(b[k]!==undefined){b.patch[k]=b[k];delete b[k]}
   }
 }
 return b
}
function syncEvents(p,e){
 for(const a of e.actions)if(a.op==='playClip'){
    const c=p.clips.find(k=>k.id===a.clipId)
    if(c)c.atMs=e.atMs+(a.offsetMs||0)
 }
}
function batch(project,commands,lib){
 Z.safeCheck(commands)
 if(!Array.isArray(commands)||commands.length<1||commands.length>256)throw Error('请提供 1 至 256 条命令')
 const p=clone(project),summary=[]
 const add=(v,at,details)=>summary.push({title:v,atMs:at,details})
 for(const cmd of commands){
  const refs=index(p),target=refs.get(cmd.target)
  switch(cmd.op){
   case 'addEvent':{
    const e=cmd.event
    if(!Array.isArray(e?.actions))throw Error('事件缺少动作')
    const ev=Z.event(e.atMs,e.name||'新事件',e.actions,e)
    ev.actions=e.actions.map(actionData)
    p.events.push(ev);syncEvents(p,ev)
    add('新增事件 · '+ev.name,ev.atMs,ev.actions.map(a=>[a.op,desc(refs.get(a.target)),a.to?desc(refs.get(a.to)):'',a.patch?.iconId,a.clipId,a.value,a.patch?.text].filter(Boolean).join(' ')).join(' / '))
    break
   }
   case 'addClip':{
    const c=cmd.clip
    if(!c?.assetId)throw Error('未指定音频')
    const clip=Z.clip(c.assetId,c.atMs,c.outMs,c)
    p.clips.push(clip)
    add('新增声音 · '+c.assetId,c.atMs,clip.track+'　'+time(clip.inMs)+' – '+time(clip.outMs))
    break
   }
   case 'updateEvent':case 'removeEvent':case 'removeClip':case 'updateClip':{
    const audio=cmd.op.endsWith('Clip'),list=audio?p.clips:p.events,i=list.findIndex(x=>x.id===cmd.id)
    if(i<0)throw Error('未找到 '+cmd.id)
    const o=list[i],remove=cmd.op.startsWith('remove')
    if(remove){
      list.splice(i,1)
      if(!audio){
        const clips=o.actions.filter(a=>a.op==='playClip').map(a=>a.clipId)
        p.clips=p.clips.filter(c=>!c.trigger||!clips.includes(c.id)||p.events.some(q=>q.actions.some(a=>a.op==='playClip'&&a.clipId===c.id)))
      }
    }else {
      const keys=audio?'assetId track atMs inMs outMs gain pitch speed fadeIn fadeOut enabled pageBound':'name track atMs enabled order holdMs durationMs actions'
      if(!cmd.patch||Object.keys(cmd.patch).some(k=>!keys.split(' ').includes(k)))throw Error('修改中含有不允许的属性')
      Object.assign(o,cmd.patch)
      if(!audio){o.actions=o.actions.map(actionData);syncEvents(p,o)}
      else if(cmd.patch.atMs!=null)for(const ev of p.events)for(const a of ev.actions){
        if(a.op==='playClip'&&a.clipId===o.id){
          if(o.atMs<ev.atMs)throw Error('请先前移触发此片段的事件')
          a.offsetMs=o.atMs-ev.atMs
        }
      }
    }
    add((remove?'删除':'修改')+(audio?'片段':'事件')+' · '+(o.name||o.id),o.atMs,JSON.stringify(cmd.patch||{}))
    break
   }
   case 'patch':
    if(!target)throw Error('目标不存在 '+cmd.target)
    patch(target.o,cmd.patch);add(target.page.name+' · '+desc(target),0,JSON.stringify(cmd.patch));break
   case 'resizeGrid':{
    if(!target?.o.cells)throw Error('目标不是网格分区')
    const g=target.o,n=cmd.count??cmd.rows*cmd.cols
    if(cmd.migrateTo&&!g.cells.slice(0,n).some(c=>c.id===cmd.migrateTo))throw Error('迁移目标不可用')
    const affected=Z.resizeGrid(p,g.id,cmd.cols,cmd.rows,n,cmd.migrateTo||false)
    if(affected.length&&!cmd.migrateTo)throw Error('请指定 migrateTo 或取消。影响事件 '+affected.map(x=>x.name).join('、'))
    add('重排分区 · '+g.name,0,cmd.cols+' 列 × '+cmd.rows+' 行，共 '+n+' 格'+(cmd.migrateTo?'，引用迁移至 '+cmd.migrateTo:''))
    break
   }
   case 'addPage':{
    const pg={id:cmd.id||uid('page'),name:String(cmd.name||'新页面'),objects:[]}
    p.pages.push(pg);add('新建页面 · '+pg.name,0,pg.id);break
   }
   case 'addObject':{
    const pg=Z.getPage(p,cmd.page);if(!pg)throw Error('页面无效')
    if(!Z.objectTypes.includes(cmd.type))throw Error('对象类型无效')
    const o=Z.newObject(cmd.type,pg.id,p.canvas)
    if(cmd.id){
      o.id=cmd.id
      if(o.cells)o.cells.forEach((c,i)=>c.id=o.id+'.c'+Z.num(i+1))
    }
    if(cmd.patch)patch(o,cmd.patch)
    pg.objects.push(o);add('新建对象 · '+o.name,0,pg.name);break
   }
   default:throw Error('不支持的命令 '+cmd.op)
  }
 }
 assertValid(p,lib)
 return {p,summary,conflicts:Z.validate(p,lib).filter(a=>a.kind==='conflict')}
}
function context(project,lib,t,focus='',scope={}){
 const s=Z.evaluate(project,t),pg=Z.getPage(s,scope.page)||s.page
 const objects=pg.objects.filter(o=>scope.mode!=='object'||o.id===focus||o.cells?.some(c=>c.id===focus))
 const known=new Set(objects.flatMap(o=>[o.id,...(o.cells||[]).map(c=>c.id)]))
 const lo=scope.startMs??0,hi=scope.endMs??project.duration
 return {revision:project.revision,atMs:t,durationMs:project.duration,width:project.canvas.width,height:project.canvas.height,currentPage:pg.id,
   pages:project.pages.map(o=>({id:o.id,name:o.name})),selected:focus,
   objects:objects.map(o=>({id:o.id,name:o.name,type:o.type,x:o.x,y:o.y,w:o.w,h:o.h,text:o.id===focus?o.text:undefined,iconId:o.iconId,cells:o.cells?.map(c=>({id:c.id,no:c.no,label:c.id===focus?c.label:undefined,iconId:c.iconId,focus:c.focus}))})),
   events:project.events.filter(e=>e.atMs>=lo&&e.atMs<hi).map(e=>({id:e.id,atMs:e.atMs,actions:e.actions.filter(a=>known.has(a.target)).map(a=>[a.op,a.target])})),
   clips:project.clips.filter(c=>c.atMs<hi&&c.atMs+Z.span(c)>lo).map(c=>({id:c.id,assetId:c.assetId,atMs:c.atMs,track:c.track})),
   assets:lib.filter(a=>!a.missing).map(a=>({id:a.id,name:a.name,kind:a.kind,pair:a.pair,duration:a.duration}))}
}
class History{
 constructor(p,lib,notify=()=>{}){
   this.lib=lib;this.notify=notify;this.reset(p)
 }
 reset(p){
   this.p=p;this.undoList=[];this.redoList=[];this.offers=new Map();this.done=new Map()
   this.epoch=uid('project');this.revision=p.revision||0
 }
 push(next,reason,ignore=false){
   assertValid(next,this.lib,ignore)
   if(JSON.stringify(next)===JSON.stringify(this.p))return false
   this.undoList.push({p:this.p,reason});if(this.undoList.length>80)this.undoList.shift()
   this.redoList=[];this.p=next;this.bump(reason);return true
 }
 change(reason,fn,ignore=false){const next=clone(this.p);fn(next);return this.push(next,reason,ignore)}
 bump(reason){this.p.revision=++this.revision;this.notify(reason)}
 undo(redo=false){
   const a=redo?this.redoList:this.undoList,b=redo?this.undoList:this.redoList
   if(!a.length)return false
   const row=a.pop();b.push({p:this.p,reason:row.reason});this.p=row.p;this.bump((redo?'重做':'撤销')+' · '+row.reason);return true
 }
 propose(commands,revision=this.revision){
   if(revision!==this.revision)throw Error('STALE_REVISION 工程已变化，请重新读取')
   const plan=batch(this.p,commands,this.lib),id=uid('plan')
   const result={id,revision,summary:plan.summary,conflicts:plan.conflicts}
   if(this.offers.size>25)this.offers.delete(this.offers.keys().next().value)
   this.offers.set(id,{...result,p:plan.p,commands})
   return result
 }
 apply(id,revision,approve){
   if(this.done.has(id))return {...this.done.get(id),duplicate:true}
   const plan=this.offers.get(id)
   if(!plan)throw Error('计划不存在或已取消')
   if(plan.revision!==this.revision||revision!==this.revision)throw Error('STALE_REVISION 工程版本冲突')
   if(!approve){this.offers.delete(id);throw Error('CANCELLED 作者拒绝修改')}
   this.push(plan.p,'应用智能体提案')
   this.offers.delete(id)
   const result={id,revision:this.revision,count:plan.summary.length}
   this.done.set(id,result)
   return result
 }
}
Object.assign(Z,{batch,context,History})
})(typeof module!=='undefined'?require('./core'):globalThis.Z)
