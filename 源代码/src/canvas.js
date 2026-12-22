'use strict'
function resizeCanvas(){
 if(!U.h||!U.state)return
 const v=$('#viewport'),paper=$('#paper'),cv=P().canvas
 const sc=U.zoom||Math.max(.08,Math.min((v.clientWidth-32)/cv.width,(v.clientHeight-28)/cv.height))
 U.viewScale=sc
 paper.style.width=Math.round(cv.width*sc)+'px';paper.style.height=Math.round(cv.height*sc)+'px'
 const c=$('#guides')
 c.width=Math.round(cv.width*sc*devicePixelRatio)
 c.height=Math.round(cv.height*sc*devicePixelRatio)
 drawOverlay()
}
function pos(e){
 const b=$('#guides').getBoundingClientRect()
 return [(e.clientX-b.left)*P().canvas.width/b.width,(e.clientY-b.top)*P().canvas.height/b.height]
}
function unrotate([x,y],o,b=o){
 const cx=b.x+b.w/2,cy=b.y+b.h/2,a=-(o.rotation||0)*Math.PI/180,r=o.scale||1
 return [cx+((x-cx)*Math.cos(a)-(y-cy)*Math.sin(a))/r,cy+((x-cx)*Math.sin(a)+(y-cy)*Math.cos(a))/r]
}
const inside=([x,y],b)=>x>=b.x&&y>=b.y&&x<=b.x+b.w&&y<=b.y+b.h
function hit(pt,whole=false){
 const ctx=$('#guides').getContext('2d')
 const objects=U.state.page.objects.slice().sort((a,b)=>(a.z||0)-(b.z||0)).reverse()
 for(const o of objects){
   if(o.hidden||o.type==='effect')continue
   const p=unrotate(pt,o)
   const isIn=inside(p,{...o,h:Math.max(o.h,6)})
   if(o.type==='grid'&&['ellipse','polygon','round'].includes(o.shape)){
     ctx.save();ctx.resetTransform();Z.path(ctx,o);const visible=ctx.isPointInPath(...p);ctx.restore()
     if(!visible)continue
   }
   if(o.type==='grid'&&!whole){
     const cells=o.cells.map((a,i)=>({a,b:Z.gridBox(o,i)})).reverse().sort((a,b)=>(b.a.z||0)-(a.a.z||0)||Number(!!b.a.focus)-Number(!!a.a.focus))
     for(const {a,b} of cells)if(!a.hidden&&inside(unrotate(p,a,b),b))return a.id
   }
   if(isIn){ctx.save();ctx.resetTransform();Z.path(ctx,{...o,h:Math.max(o.h,6)});const v=ctx.isPointInPath(...p);ctx.restore();if(v)return o.id}
 }
 return ''
}
function boxFor(r){
 if(!r)return null
 if(!r.parent)return r.o
 return Z.gridBox(r.parent,r.parent.cells.indexOf(r.o))
}
function handles(o){
 const {x,y,w,h}=o
 const list=[['nw',x,y],['n',x+w/2,y],['ne',x+w,y],['e',x+w,y+h/2],['se',x+w,y+h],['s',x+w/2,y+h],['sw',x,y+h],['w',x,y+h/2]]
 if(o.shape==='polygon')for(const [i,[a,b]] of (o.points||[]).entries())list.unshift(['pt'+i,x+a*w,y+b*h])
 if(o.shape==='round'||o.radius)list.unshift(['radius',x+Math.max(8,o.radius||0),y+11/U.viewScale])
 return list
}
function handleAt(p){
 if(U.sel.length!==1)return
 const r=getRuntime(U.sel[0])
 if(!r||r.parent||r.o.locked)return
 const q=unrotate(p,r.o)
 return handles(r.o).find(([,x,y])=>Math.hypot(q[0]-x,q[1]-y)<=6.8/U.viewScale)?.[0]
}
function drawOverlay(){
 const cv=$('#guides')
 if(!cv||!U.state)return
 const c=cv.getContext('2d')
 c.resetTransform();c.clearRect(0,0,cv.width,cv.height)
 if(U.clock.playing||U.preview||document.body.classList.contains('large'))return
 c.scale(cv.width/P().canvas.width,cv.height/P().canvas.height)
 const unit=1/U.viewScale
 if(U.snapLines?.length){
  c.lineWidth=unit;c.strokeStyle='#e961bb';c.setLineDash([4*unit,3*unit])
  for(const [k,v] of U.snapLines){
   c.beginPath();c.moveTo(k==='x'?v:0,k==='y'?v:0);c.lineTo(k==='x'?v:P().canvas.width,k==='y'?v:P().canvas.height);c.stroke()
  }c.setLineDash([])
 }
 for(const id of U.sel){
  const r=getRuntime(id)
  if(!r||r.page!==U.state.page||r.o.hidden||r.o===r.page)continue
  const o=r.o,b=boxFor(r)
  c.save()
  if(r.parent)Z.trans(c,r.parent)
  Z.trans(c,o,b);c.globalAlpha=1;c.shadowColor='transparent'
  c.lineWidth=1.6*unit;c.strokeStyle='#008fef'
  if(o.locked&&!r.parent)c.setLineDash([5*unit,3*unit])
  c.strokeRect(b.x,b.y,b.w,b.h)
  if(!r.parent&&!o.locked&&U.sel.length===1){
    for(const [k,x,y] of handles(o).reverse()){
      c.beginPath()
      const v=k.startsWith('pt')||k==='radius'
      if(v)c.arc(x,y,4.7*unit,0,Math.PI*2)
      else c.rect(x-3.5*unit,y-3.5*unit,7*unit,7*unit)
      c.fillStyle=v?'#ffd581':'white';c.fill();c.stroke()
    }
  }
  c.restore()
 }
}
function snapAxis(value,size,axis,id,raw=false){
 if(!U.magnet||raw)return Math.round(value)
 const extent=axis==='x'?'w':'h',max=axis==='x'?P().canvas.width:P().canvas.height
 const targets=[0,max,max/2]
 for(const o of U.state.page.objects)if(!o.hidden&&o.id!==id)targets.push(o[axis],o[axis]+o[extent],o[axis]+o[extent]/2)
 let dist=5/U.viewScale,best=Math.round(value/8)*8,guide
 for(const t of targets)for(const start of [0,size/2,size]){
   const d=Math.abs(value+start-t)
   if(d<dist){dist=d;best=t-start;guide=t}
 }
 if(guide!=null)U.snapLines.push([axis,guide])
 return Math.round(best)
}
function bindCanvas(){
 const cv=$('#guides')
 cv.oncontextmenu=e=>{
  e.preventDefault()
  const k=hit(pos(e),e.altKey)
  if(k&&!U.sel.includes(k))selectObject(k)
  const r=ref()
  popup({x:e.clientX,y:e.clientY},r?.parent?[
    ['reveal','揭示格子','eye'],['focus','设置焦点','diamond'],['transfer','转入另一格','arrow'],['reset-cell','重置格子','undo'],['parent','选中分区','grid'],['add-event','添加事件','key']
  ]:r?[['lock',r.o.locked?'解锁窗口':'锁定窗口','lock'],['duplicate','复制对象','copy'],['front','置于顶层','up'],['back','移到底层','down'],['add-event','添加事件','key'],['delete','删除','trash']]:[['add-text','添加文字','text'],['add-grid','添加分区','grid'],['page-lock','解锁整页','unlock']])
 }
 cv.ondblclick=e=>{
  const r=ref(hit(pos(e)))
  if(!r)return
  selectObject(r.o.id)
  if(r.parent){U.tab='assets';leftPanel();$('#inspector [data-k="obj.label"]')?.focus()}
  else $('#inspector textarea')?.focus()
 }
 cv.onpointermove=e=>{
  if(U.dragging)return
  const key=handleAt(pos(e)),r=getRuntime(hit(pos(e)))
  cv.style.cursor=key?(key.startsWith('pt')?'crosshair':key==='radius'?'ew-resize':key+'-resize'):r?.parent?'pointer':r&&!r.o.locked?'move':r?'pointer':'default'
 }
 cv.onpointerdown=e=>{
  if(e.button!==0||document.body.classList.contains('large'))return
  const p0=pos(e),key=handleAt(p0)
  const k=key?U.sel[0]:hit(p0,e.altKey)
  if(!key&&(!U.sel.includes(k)||e.ctrlKey||e.shiftKey||U.sel.length===1))selectObject(k,e.ctrlKey||e.shiftKey)
  const r=getRuntime(k)
  if(!r||!U.sel.includes(k)||e.ctrlKey||e.shiftKey||(!r.parent&&r.o.locked)||(r.parent&&r.parent.locked))return
  const obj=r.o,initial=Z.clone(obj)
  const all=U.sel.map(id=>getRuntime(id)).filter(x=>x&&!x.parent&&!x.o.locked).map(x=>Z.clone(x.o))
  const start=unrotate(p0,r.parent||obj)
  let patches=[]
  function move(evt){
    let pt=unrotate(pos(evt),r.parent||obj)
    const raw=pos(evt)
    const dx=!r.parent&&!key?raw[0]-p0[0]:pt[0]-start[0],dy=!r.parent&&!key?raw[1]-p0[1]:pt[1]-start[1]
    if(!U.dragging&&Math.abs(dx)+Math.abs(dy)<3/U.viewScale)return
    U.dragging=true;U.snapLines=[];patches=[]
    if(r.parent)patches=[[k,{dx:Math.round((obj.dx||0)+dx),dy:Math.round((obj.dy||0)+dy)}]]
    else if(key?.startsWith('pt')){
      const points=Z.clone(obj.points)
      points[Number(key.slice(2))]=[Z.clamp((pt[0]-obj.x)/obj.w,0,1),Z.clamp((pt[1]-obj.y)/obj.h,0,1)]
      patches=[[k,{points}]]
    }else if(key==='radius')patches=[[k,{radius:Math.round(Z.clamp(pt[0]-obj.x,0,Math.min(obj.w,obj.h)/2))}]]
    else if(key){
      let {x,y,w,h}=obj
      if(key.includes('w')){const n=Math.min(x+w-12,snapAxis(x+dx,0,'x',k,evt.altKey));w+=x-n;x=n}
      if(key.includes('n')){const n=Math.min(y+h-4,snapAxis(y+dy,0,'y',k,evt.altKey));h+=y-n;y=n}
      if(key.includes('e'))w=Math.max(12,snapAxis(x+w+dx,0,'x',k,evt.altKey)-x)
      if(key.includes('s'))h=Math.max(4,snapAxis(y+h+dy,0,'y',k,evt.altKey)-y)
      if(obj.cells)h=Math.max(h,(obj.header||0)+(obj.gap+4)*obj.rows)
      patches=[[k,{x,y,w,h}]]
    }else {
      const x=snapAxis(initial.x+dx,initial.w,'x',k,evt.altKey),y=snapAxis(initial.y+dy,initial.h,'y',k,evt.altKey)
      patches=all.map(o=>[o.id,{x:o.x+x-initial.x,y:o.y+y-initial.y}])
    }
    U.draft=Z.clone(P())
    for(const [id,v] of patches)patchAt(U.draft,[id],v,'移动窗口')
    paint(U.clock.time,true)
    const w=U.liveWarnings?.find(w=>w.id===k||ref(w.id)?.parent?.id===k)
    const info=$('#viewerBottom .ellipsis')
    if(info)info.textContent=w?w.msg:Object.entries(patches[0]?.[1]||{}).filter(q=>typeof q[1]==='number').map(([k,v])=>k+' '+Math.round(v)).join('   ')
  }
  function end(evt){
    window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end)
    U.dragging=false;U.draft=null;U.snapLines=[]
    if(patches.length&&evt.type==='pointerup')settle(()=>change('调整画布窗口',p=>{for(const [id,v] of patches)patchAt(p,[id],v,'调整画布窗口')}))
    else paint(U.clock.time,true)
  }
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end)
 }
 cv.ondragover=e=>e.preventDefault()
 cv.ondrop=e=>{
  e.preventDefault()
  const id=e.dataTransfer.getData('application/x-zhapi')
  if(!id)return
  const k=hit(pos(e));selectObject(k);settle(()=>assignAsset(id,'auto',k))
 }
 $('#viewport').onwheel=e=>{
   if(!e.ctrlKey)return
   e.preventDefault();zoom(e.deltaY>0?-.1:.1)
 }
 new ResizeObserver(()=>{if(U.ready)resizeCanvas()}).observe($('#viewport'))
}
function zoom(step){
 U.zoom=step?Z.clamp(U.viewScale+step,.1,3):0;resizeCanvas();viewerBar()
}
function applyDesk(){
 const style=document.documentElement.style,pref=U.prefs
 for(const name of ['left','right','bottom']){
   const el=$('#'+name),dock=pref[name]||{}
   el.classList.toggle('floating',!!dock.floating)
   style.removeProperty('--'+name)
   if(dock.floating||dock.size){
    const n=name==='bottom'?Z.clamp(dock.size||232,148,Math.max(149,innerHeight-345)):Z.clamp(dock.size||262,212,innerWidth*.31)
    style.setProperty('--'+name,(dock.floating?0:n)+'px')
   }
   if(dock.floating){
     const w=Z.clamp(dock.w||290,235,innerWidth-20),h=Z.clamp(dock.h||465,180,innerHeight-65)
     el.style.cssText=`left:${Z.clamp(dock.x||20,0,innerWidth-w)}px;top:${Z.clamp(dock.y||70,0,innerHeight-h)}px;width:${w}px;height:${h}px;`
   }else el.style.cssText=''
   if(dock.color)el.style.background=dock.color
 }
 for(const name of ['base','panel','accent'])if(pref[name])style.setProperty('--'+name,pref[name]);else style.removeProperty('--'+name)
}
function saveDesk(){setLocal('studio-ui',U.prefs)}
function dockPanel(name,float){
 const d=U.prefs[name]??={}
 const b=$('#'+name).getBoundingClientRect()
 Object.assign(d,{floating:float??!d.floating,x:b.left||15,y:b.top,w:b.width,h:b.height})
 applyDesk();saveDesk();requestAnimationFrame(()=>drawTimeline(true))
}
function bindDesk(){
 applyDesk()
 document.addEventListener('pointerdown',e=>{
  const split=e.target.closest('[data-split]'),grip=e.target.closest('[data-dock]')
  if(!split&&!grip||e.button!==0)return
  const name=split?.dataset.split||grip.dataset.dock,x=e.clientX,y=e.clientY
  const d=U.prefs[name]??={},el=$('#'+name),b=el.getBoundingClientRect()
  let moved=false
  function move(v){
    if(!moved&&Math.abs(v.clientX-x)+Math.abs(v.clientY-y)<4)return
    moved=true
    if(split)d.size=name==='left'?v.clientX:name==='right'?innerWidth-v.clientX:innerHeight-v.clientY
    else Object.assign(d,{floating:true,x:b.left+v.clientX-x,y:b.top+v.clientY-y,w:b.width,h:b.height})
    applyDesk()
  }
  function up(v){
   window.removeEventListener('pointermove',move)
   if(grip&&!moved)dockPanel(name)
   else if(grip&&(v.clientX<22||v.clientX>innerWidth-22||v.clientY>innerHeight-22))dockPanel(name,false)
   saveDesk();drawTimeline(true)
  }
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',up,{once:true})
 })
 const ro=new ResizeObserver(list=>{
  for(const {target:el} of list){
   if(el.classList.contains('floating')){
     const r=el.getBoundingClientRect()
     Object.assign(U.prefs[el.id],{w:r.width,h:r.height})
     saveDesk()
   }
  }
 })
 for(const id of ['left','right','bottom'])ro.observe($('#'+id))
 window.addEventListener('resize',()=>{applyDesk();if(U.ready)drawTimeline(true)})
}
