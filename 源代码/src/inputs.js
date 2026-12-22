'use strict'
async function editField(el){
 if(!el.dataset.k)return
 const key=el.dataset.k,[group,name]=key.split('.')
 const v=val(el),o=ref()?.o
 if(el.type==='number'&&(!el.checkValidity()||el.value===''))throw Error('数值不在可用范围内')
 if(el.type==='text'&&el.pattern&&v&&!/^#[0-9a-f]{6}$/i.test(v))throw Error('颜色请用 # 加六位十六进制数')
 if(key==='linked'){U.linked=!!v;return}
 if(key==='provider'){U.provider=v;setLocal('provider',v);return}
 if(key==='scope'){U.scope=v;return}
 if(key==='bg')return setBackground(v)
 if(key==='duration'){
    const t=Z.ms(v)
    if(t<=0)throw Error('请输入有效时长')
    const count=P().events.filter(e=>e.atMs>=t).length
    if(count){await ask('时长不足',count+' 个事件在新片尾之后。请先移动或移除这些事件。','知道了');inspectPanel(true);return}
    change('改变作品时长',p=>p.duration=t)
 }else if(key==='canvas-size'){
   let size=v==='custom'?null:v.split('x').map(Number)
   if(!size){
    const q=await modal('自定义尺寸',row('宽度',numberField('w',P().canvas.width,128,4096,2))+row('高度',numberField('h',P().canvas.height,128,4096,2)),'应用')
    if(!q)return inspectPanel()
    size=[q.w,q.h]
   }
   change('调整画布',p=>{
     const [w,h]=size,sx=w/p.canvas.width,sy=h/p.canvas.height,sm=Math.min(sx,sy)
     const scale=o=>{
       for(const k of ['x','w','dx'])if(Number.isFinite(o[k]))o[k]=Math.round(sx*o[k]*10)/10
       for(const k of ['y','h','dy','header'])if(Number.isFinite(o[k]))o[k]=Math.round(sy*o[k]*10)/10
       for(const k of ['fontSize','numberSize','labelSize','radius','gap','border','placeholderSize'])if(Number.isFinite(o[k]))o[k]=Math.round(sm*o[k]*10)/10
     }
     for(const g of p.pages)for(const obj of g.objects){scale(obj);for(const c of obj.cells||[])scale(c)}
     for(const e of p.events)for(const a of e.actions){if(a.patch)scale(a.patch);if(a.fromPatch)scale(a.fromPatch)}
     Object.assign(p.canvas,{width:w,height:h})
   })
 }else if(key==='scheme'){
   if(!v)return
   change('更换全局配色',p=>{p.canvas.palette=v==='original'?Z.palette():v==='green'?Z.build('case4').canvas.palette:v==='dusk'?{...Z.palette(),bg:'#d9dedf',ink:'#192638',header:'#8ba6bc',header2:'#9fb2c5',empty:'#f9fafc',known:'#c4d2e0',focus:'#d87746'}:Z.clone(p.palettes[+v.slice(8)].data)})
 }else if(group==='p')change('修改工程',p=>{p[name]=name==='fps'?Number(v):v})
 else if(group==='pg')change('修改页面',p=>{Z.getPage(p,currentPage().id)[name]=v})
 else if(group==='canvas')change('修改画布',p=>p.canvas[name]=v)
 else if(group==='palette')change('修改全局色彩',p=>{if(v)p.canvas.palette[name]=v})
 else if(group==='gain')change('轨道音量',p=>p.tracks.find(t=>t.id===name).gain=v)
 else if(group==='grid'&&o?.cells){
   let cols=name==='cols'?v:o.cols,rows=name==='rows'?v:o.rows,total=name==='total'?v:o.cells.length
   if(name==='rows'||name==='cols')total=cols*rows
   rows=Math.max(rows,Math.ceil(total/cols))
   const candidate=Z.clone(P())
   const affected=Z.resizeGrid(candidate,o.id,cols,rows,total)
   if(affected.length){
    const result=await modal('以下事件指向将被移除的格子',`<div class="prose">${affected.map(e=>esc(fmt(e.atMs)+'　'+e.name)).join('\n')}</div>`+row('迁移至',selectField('to','',o.cells.slice(0,total).map(c=>[c.id,c.no+(o.suffix||'')]))),'迁移并缩减')
    if(!result)return inspectPanel(true)
    Z.resizeGrid(candidate,o.id,cols,rows,total,result.to)
   }
   U.h.push(candidate,'调整分区格数')
 }else if(group==='obj'&&o){
   let patch={[name]:v}
   if(name==='mode'&&v==='auto'&&!o.group){
     const group=o.cells?o:currentPage().objects.find(g=>g.cells)
     if(!group){inspectPanel(true);throw Error('请先在本页新建分区')}
     patch.group=group.id
   }
   if(name==='shape'){
     if(v==='polygon')patch.points=Z.clone(o.points||[[.04,.04],[.96,.04],[.96,.96],[.04,.96]])
     if(v==='round')patch.radius=o.radius||20
     if(v==='rect')patch.radius=0
   }
   if(name==='iconId'&&v){patch.revealed=true;patch.destination=''}
   if(name==='revealed'&&!v&&ref().parent)return resetCell()
   if(name==='bold')patch.weight=v?750:400
   editSelection(patch,'设置对象属性',['rows','no','locked'].includes(name))
 }else if(group==='ev'){
  change('更新事件',p=>{
   const e=p.events.find(t=>t.id===U.eventId)
   if(name==='time')shiftEvent(p,e,Z.ms(v));else {e[name]=v;if(name==='track')e.manualTrack=true}
  })
  if(name==='time')jump(currentEvent().atMs)
 }else if(group==='clip'){
   const c=currentClip()
   if(name==='assetId'&&asset(v)?.duration<c.outMs){
     const q=await modal('替换音源长度不足','原出点超出新音源 '+(c.outMs-asset(v).duration)+' 毫秒。'+check('trim',false,'将源出点缩至新音源结尾，作品落点不变'),'继续替换')
     if(!q)return inspectPanel(true)
     if(q.trim&&c.inMs>=asset(v).duration)throw Error('请先缩短源入点')
     U.allowRange=!q.trim
     change('更换声音',p=>{const cl=p.clips.find(k=>k.id===c.id);cl.assetId=v;if(q.trim)cl.outMs=asset(v).duration},true)
   }else{
     change('编辑声音',p=>{
       const cl=p.clips.find(k=>k.id===c.id)
       if(name==='time')shiftClip(p,c.id,Z.ms(v));else cl[name]=v
     },true)
   }
   U.allowRange=Z.validate(P(),U.base).some(x=>x.kind==='range')
   if(name==='time')jump(currentClip().atMs)
 }
}
function resetCell(){
 const ids=U.sel.filter(k=>ref(k)?.parent)
 if(atTime())addEvent(ids.map(target=>({op:'resetCell',target})),'重置格子')
 else change('重置格子',p=>{const refs=Z.index(p);ids.forEach(id=>Z.resetCell(refs.get(id).o))})
}
function bindInputs(){
 $('#inspector').onchange=e=>Promise.resolve().then(()=>editField(e.target)).catch(err=>{refresh(true);fail(err)})
 $('#leftBody').onchange=e=>settle(()=>editField(e.target))
 $('#inspector').addEventListener('input',e=>{
   const el=e.target
   if(el.type!=='color'&&el.tagName!=='TEXTAREA')return
   const key=el.dataset.k
   if(!key)return
   const [group,name]=key.split('.')
   if(el.type==='color'&&el.nextElementSibling)el.nextElementSibling.value=el.value
   if(['obj','pg','palette'].includes(group)){
     const draft=Z.clone(P())
     if(group==='obj')patchAt(draft,U.sel,{[name]:el.value},'预览')
     if(group==='pg')Z.getPage(draft,currentPage().id)[name]=el.value
     if(group==='palette')draft.canvas.palette[name]=el.value
     U.draft=draft;paint(U.clock.time,true);U.draft=null
   }
 })
 $('#viewerTools').onchange=e=>{
  if(e.target.id==='pageSelect')viewPage(e.target.value)
 }
 $('#inspector').addEventListener('pointerdown',e=>{
  const id=e.target.closest('[data-cmd]')?.dataset.cmd
  if(['color-span','bold-span'].includes(id))e.preventDefault()
 })
}
