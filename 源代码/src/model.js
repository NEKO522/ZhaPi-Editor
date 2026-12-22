'use strict';
(function(Z){
const {uid,clone,num,index,ordered,ops,soundOps,span,getRefs,desc,gridBox}=Z
function cell(group,n,number=num(n)){return {id:group+'.c'+num(n),no:number,revealed:false}}
function grid(id,name,x,y,w,h,cols,rows,options={}){
 return {type:'grid',id,name,x,y,w,h,cols,rows,locked:true,header:28,gap:0,border:2,fontSize:18,numberSize:14,placeholder:'?',cells:Array.from({length:cols*rows},(_,n)=>cell(id,n+1)),...options}
}
function text(id,name,str,x,y,w,h,fontSize,bold=false,options={}){
 return {type:'text',id,name,text:str,x,y,w,h,fontSize,bold,leading:1.4,locked:true,...options}
}
function newObject(type,prefix,canvas){
 const id=uid(prefix+'.'+type)
 const x=Math.round(canvas.width*.08),y=Math.round(canvas.height*.32)
 const w=Math.round(canvas.width*.65),h=160
 const o={id,type,x,y,w,h,locked:false}
 if(type==='grid')return grid(id,'新分区',x,y,w,260,3,2,{locked:false})
 if(type==='line')return {...o,name:'分隔线',h:2}
 if(type==='legend')return {...o,name:'图例',rows:2,items:Array.from({length:12},(_,i)=>'face-'+num(i+1)),h:96}
 if(type==='image')return {...o,name:'插图',imageId:'face-06',w:168,h:168}
 if(type==='effect')return {...o,name:'边缘光',x:0,y:0,w:canvas.width,h:canvas.height,opacity:.65,locked:true}
 if(type==='counter')return {...o,name:'计数器',mode:'manual',value:0,w:132,h:80,fontSize:26}
 if(type==='notice')return {...o,name:'通知条',text:'新通知',y:Math.round(canvas.height*.78),h:45,fontSize:19,fill:'#131c27',ink:'#ffffff'}
 if(type==='clock')return {...o,name:'剧情时间',text:'08:00',h:54,w:180,fontSize:30,bold:true}
 return {...o,name:'文本',text:'双击修改文字',fontSize:26,leading:1.4}
}
function fresh(name='未命名作品'){
 return {version:1,id:uid('project'),name,revision:0,duration:20000,fps:30,startPage:'p1',canvas:{width:720,height:960,font:'NotoSC',quality:'src',palette:palette()},pages:[{id:'p1',name:'第 1 页',objects:[]}],events:[],clips:[],tracks:['music','sfx','voice'].map((id,i)=>({id,name:['音乐','音效','人声'][i],gain:1})),resources:[],macros:[],pairs:[],layouts:[],palettes:[]}
}
function palette(){return {bg:'#e0f6fa',ink:'#0b1b21',line:'#152b2f',muted:'#405e65',header:'#bedfe1',header2:'#a8cbd1',empty:'#f7fcfb',known:'#d1d9ec',danger:'#914f53',focus:'#1ab2b4',placeholder:'#87969c',legend:'#070a0d'}}
function clip(assetId,atMs,outMs,extra={}){return {id:uid('clip'),track:'sfx',assetId,atMs,inMs:0,outMs,gain:.66,speed:1,pitch:0,fadeIn:0,fadeOut:0,enabled:true,...extra}}
function event(atMs,name,actions,extra={}){return {id:uid('event'),atMs,order:10,name,enabled:true,track:'cell',actions,...extra}}
const reId=/^[\w.\-\u3400-\u9fff]{1,144}$/u
const objectTypes=['text','grid','clock','image','line','effect','counter','notice','legend']
const styleKeys=new Set(('x y w h name dx dy z shape radius points rotation scale hidden locked opacity fillAlpha label tag state text font fontSize weight leading bold align ink fill stroke border headerColor headerInk highlight iconId imageId backgroundId focus revealed score destination mode filter group value unit prefix suffix placeholder emptyTag note iconScale iconMode fit cropX cropY mask no active showCount progress shadow known muted gap header cellRadius numberSize labelSize placeholderSize focusWidth capacity glow beds hideNumbers').split(' '))
const numeric=new Set('x y w h dx dy z rotation scale opacity fillAlpha radius fontSize weight leading border header iconScale cropX cropY mask gap cellRadius numberSize labelSize placeholderSize focusWidth shadow capacity'.split(' '))
function validateProp(k,v){
 if(!styleKeys.has(k))return '不支持的属性 '+k
 if(numeric.has(k)&&(!Number.isFinite(v)||Math.abs(v)>100000))return '数值参数无效 '+k
 if(['w','h','scale','fontSize','leading','iconScale','capacity'].includes(k)&&v<=0)return '尺寸或缩放必须大于零 '+k
 if(['opacity','fillAlpha','mask','cropX','cropY'].includes(k)&&(v<0||v>1))return '属性范围应在 0 到 1 之间 '+k
 if(['radius','gap','border','header','cellRadius','shadow'].includes(k)&&v<0)return '属性不能为负 '+k
 if(k==='shape'&&!['round','rect','ellipse','polygon'].includes(v))return '形状无效'
 if(k==='points'&&(!Array.isArray(v)||v.length<3||v.length>256||v.some(q=>!Array.isArray(q)||q.length!==2||q.some(z=>!Number.isFinite(z)||z<0||z>1))))return '顶点数据无效'
 if(k!=='points'&&v!==null&&typeof v==='object')return '属性值类型错误 '+k
 if(['fill','ink','stroke','headerColor','headerInk','highlight','known','muted'].includes(k)&&v&&!/^#[0-9a-f]{6}$/i.test(v))return '颜色格式不正确 '+k
 return ''
}
function safeCheck(o,d=0){
 if(d>40)throw Error('工程层级过深')
 if(!o||typeof o!=='object')return
 for(const k in o){
  if(['__proto__','prototype','constructor'].includes(k))throw Error('无效字段')
  safeCheck(o[k],d+1)
 }
}
function validate(p,library=[],detailed=true){
 safeCheck(p)
 if(p?.version!==1||!p.pages?.length||!p.canvas?.palette||![p.pages,p.events,p.clips,p.tracks,p.macros,p.resources,p.pairs,p.palettes].every(Array.isArray))throw Error('工程版本不兼容或缺少必要字段')
 if(!Number.isSafeInteger(p.revision)||p.revision<0||p.revision>1e12)throw Error('工程版本号无效')
 if(p.pages.some(g=>!Array.isArray(g.objects)||g.objects.some(o=>!objectTypes.includes(o.type)||o.type==='grid'&&!Array.isArray(o.cells)||o.type==='legend'&&!Array.isArray(o.items))))throw Error('页面或对象类型无效')
 const refs=index(p),ids=new Set(),problems=[],res=new Map([...library,...(p.resources||[])].map(a=>[a.id,a]))
 const issue=(msg,id='',at=0,level='error',kind='schema',eventId='')=>problems.push({msg,id,at,level,kind,eventId})
 const reg=id=>{if(typeof id!=='string'||!reId.test(id)||ids.has(id))issue('标识为空、重复或含特殊字符 '+String(id),id);ids.add(id)}
 const need=(id,kind,target,at,ev='')=>{if(!id||!res.has(id)||res.get(id).missing||res.get(id).kind!==kind)issue('缺少'+(kind==='audio'?'声音':'图像')+' '+(id||'（空）'),target,at,'error','resource',ev)}
 if(!Number.isInteger(p.duration)||p.duration<100||p.duration>3600000)issue('时长请设置在 0.1 秒至 1 小时内')
 if(!p.pages.some(x=>x.id===p.startPage))issue('起始页不存在',p.startPage)
 if(p.tracks.length!==3||!['music','sfx','voice'].every(k=>p.tracks.some(t=>t.id===k&&Number.isFinite(t.gain)&&t.gain>=0&&t.gain<=6)))issue('音轨或轨道增益无效')
 for(const a of p.resources){
    reg(a.id)
    if(library.some(k=>k.id===a.id)||!['image','audio'].includes(a.kind)||typeof a.name!=='string'||!a.src)issue('个人素材记录无效',a.id)
    if(a.kind==='audio'&&(!Number.isInteger(a.duration)||a.duration<1))issue('音频时长无效',a.id)
 }
 for(const m of p.macros){reg(m.id);if(!Array.isArray(m.actions)||!Array.isArray(m.clips)||m.actions.some(a=>!ops.includes(a.op)))issue('预设动作无效',m.id)}
 for(const pair of p.pairs){need(pair.iconId,'image',pair.iconId,0);if(pair.audioId)need(pair.audioId,'audio',pair.audioId,0)}
 if(![24,25,27,30,50,60].includes(p.fps))issue('帧率无效')
 if([p.canvas.width,p.canvas.height].some(n=>!Number.isInteger(n)||n<128||n>4096||n%2))issue('画布宽高须为 128 至 4096 的偶数')
 for(const pg of p.pages){
  reg(pg.id)
  if(pg.backgroundId)need(pg.backgroundId,'image',pg.id,0)
  for(const o of pg.objects){
   reg(o.id)
   if(![o.x,o.y,o.w,o.h].every(Number.isFinite)||o.w<=0||o.h<=0)issue('窗口尺寸无效',o.id)
   if(o.fontSize!=null&&!(o.fontSize>=2&&o.fontSize<=480))issue('字号无效',o.id)
   if(o.shape==='polygon'&&(!(o.points?.length>=3)||o.points.some(q=>!Number.isFinite(q[0])||!Number.isFinite(q[1]))))issue('多边形需要至少三个有效顶点',o.id)
   if(o.type==='grid'){
    if(!Number.isInteger(o.cols)||o.cols<1||!Number.isInteger(o.rows)||o.rows<1||o.rows>100||o.cols>100||!o.cells.length||o.cells.length>1000||o.rows*o.cols<o.cells.length)issue('行列与格数不匹配',o.id)
    else {const b=gridBox(o,0);if(b.w<=0||b.h<=0)issue('标题或间距超过窗口',o.id);else if(detailed&&(b.w<40||b.h<34))issue('单格太小，内容可能遮挡',o.id,0,'warn')}
    for(const c of o.cells){reg(c.id);if(c.iconId)need(c.iconId,'image',c.id,0)}
   }
   if(o.mode==='auto'&&o.group&&!refs.get(o.group)?.o?.cells)issue('自动计数引用无效',o.id)
   if(o.type==='image')need(o.imageId,'image',o.id,0)
   if(o.type==='legend')for(const id of o.items)need(id,'image',o.id,0)
  }
 }
 const clipIds=new Set(p.clips.map(c=>c.id))
 for(const c of p.clips){
  reg(c.id)
  need(c.assetId,'audio',c.id,c.atMs)
  const src=res.get(c.assetId)
  if(!p.tracks.some(t=>t.id===c.track))issue('音轨不存在',c.id,c.atMs)
  if(![c.speed,c.pitch??0,c.gain,c.fadeIn??0,c.fadeOut??0].every(Number.isFinite)||!(c.speed>=.25&&c.speed<=4&&Math.abs(c.pitch||0)<=24&&c.gain>=0&&c.gain<=6))issue('速度、增益或变调越界',c.id,c.atMs)
  if(![c.atMs,c.inMs,c.outMs].every(Number.isInteger)||c.atMs<0||c.inMs<0||c.outMs<=c.inMs||(c.fadeIn||0)<0||(c.fadeOut||0)<0)issue('声音时间无效',c.id,c.atMs)
  if(src&&c.outMs>src.duration)issue('音源长度不足，缺 '+(c.outMs-src.duration)+' 毫秒',c.id,c.atMs,'error','range')
  if(c.atMs+span(c)>p.duration&&detailed)issue('声音超出片尾 '+(c.atMs+span(c)-p.duration)+' 毫秒',c.id,c.atMs,'warn','range')
 }
 const writes=new Map()
 for(const e of p.events){
  reg(e.id)
  if(!Number.isInteger(e.atMs)||e.atMs<0||e.atMs>=p.duration)issue('事件落点超出作品',e.id,e.atMs)
  if(!Number.isFinite(e.order)||!['cell','image','text','page'].includes(e.track))issue('事件顺序或轨道无效',e.id,e.atMs)
  if(!Array.isArray(e.actions)||!e.actions.length){issue('缺少动作',e.id,e.atMs);continue}
  for(const a of e.actions){
    const r=refs.get(a.target),op=a.op
    const err=m=>issue(m,a.target||a.clipId||e.id,e.atMs,'error','event',e.id)
    if(!ops.includes(op)){err('不支持的动作 '+op);continue}
    if([a.holdMs,a.durationMs,a.offsetMs,e.durationMs,e.holdMs].some(n=>n!==undefined&&(!Number.isInteger(n)||n<0)))err('持续时间或偏移无效')
    if(e.atMs+(a.offsetMs||0)>=p.duration)err('动作偏移后超出片尾')
    if(soundOps.includes(op)){
      if(!clipIds.has(a.clipId)&&!(['stopClip','pauseClip','fadeClip'].includes(op)&&p.tracks.some(t=>t.id===a.target)))err('找不到声音片段')
      continue
    }
    if(!r){err('目标已丢失 '+(a.target||''));continue}
    if(['goPage','setBackground'].includes(op)&&r.page!==r.o)err('动作需指向页面')
    if(['setCell','focus','resetCell','transfer'].includes(op)&&!r.parent)err('动作需指向具体格子')
    if(op==='transfer'&&(!refs.get(a.to)?.parent||a.to===a.target))err('转移目标无效')
    if(op==='goPage'&&a.inherit?.some(m=>!refs.get(m.from)?.parent||!refs.get(m.to)?.parent||refs.get(m.to).page.id!==a.target))err('继承格子引用无效')
    if(op==='count'&&!refs.get(a.group)?.o?.cells)err('计数分区无效')
    if(op==='setImage'||a.assetId)need(a.assetId,'image',a.target,e.atMs,e.id)
    for(const [key,v] of [...Object.entries(a.patch||{}),...Object.entries(a.fromPatch||{})]){
     const failure=validateProp(key,v)
     if(failure)err(failure)
     if(key==='group'&&v&&!refs.get(v)?.o?.cells)err('目标分区不存在')
     if(['type','id','cells','objects','rows','cols','items','resources'].includes(key))err('动作不能直接改变结构')
     if(['iconId','backgroundId','imageId'].includes(key)&&v)need(v,'image',a.target,e.atMs,e.id)
     if(['x','y','w','h','dx','dy','scale','rotation','opacity','mask','z','fontSize'].includes(key)&&(!Number.isFinite(v)||(['w','h','scale','fontSize'].includes(key)&&v<=0)))err('数值参数无效 '+key)
    }
    if(e.enabled!==false&&detailed){
      const fields=a.patch?Object.keys(a.patch):[{setText:'text',setClock:'text',goPage:'page',show:'hidden',hide:'hidden',focus:'focus'}[op]||op]
      for(const f of fields){
       const k=[e.atMs+(a.offsetMs||0),op==='goPage'?'*':a.target,f].join('|')
       if(writes.has(k)&&writes.get(k)!==e.id)issue('同刻写入 '+desc(r)+' · '+f+'，请检查顺序',a.target,e.atMs,'warn','conflict',e.id)
       writes.set(k,e.id)
      }
    }
  }
 }
 return problems
}
function assertValid(p,lib,ignoreRange=false){
 const errors=validate(p,lib,false).filter(w=>w.level==='error'&&!(ignoreRange&&['range','resource'].includes(w.kind)))
 if(errors.length)throw Error(errors.slice(0,4).map(x=>x.msg+' '+x.id).join('\n'))
}
function remap(obj,map){
 if(typeof obj==='string')return map.get(obj)||obj
 if(Array.isArray(obj))return obj.map(k=>remap(k,map))
 if(obj&&typeof obj==='object')return Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,remap(v,map)]))
 return obj
}
function duplicate(o){
 const map=new Map()
 function walk(x){map.set(x.id,uid('copy'));for(const e of x.objects||x.cells||[])walk(e)}
 walk(o)
 const copy=remap(o,map)
 copy.name=o.name+' 副本'
 return {copy,map}
}
function resizeGrid(p,id,cols,rows,n,move=false){
 const r=index(p).get(id),g=r?.o
 if(!g?.cells||![n,rows,cols].every(Number.isInteger)||n>cols*rows||n<1||n>1000)throw Error('请检查行、列和格数')
 const lost=g.cells.slice(n).map(c=>c.id)
 const affected=p.events.filter(e=>getRefs(e).some(k=>lost.includes(k)))
 if(affected.length&&!move)return affected
 if(affected.length){
   const table=new Map(lost.map((k,i)=>[k,typeof move==='string'?move:g.cells[Math.max(0,n-lost.length+i)%n].id]))
   p.events=remap(p.events,table)
   p.macros=remap(p.macros,table)
 }
 g.cells.length=Math.min(n,g.cells.length)
 while(g.cells.length<n){
  const next=cell(id,g.cells.length+1)
  if(index(p).has(next.id))next.id=uid('cell')
  g.cells.push(next)
 }
 g.rows=rows;g.cols=cols
 return []
}
Object.assign(Z,{cell,grid,text,newObject,fresh,palette,event,clip,validate,assertValid,remap,duplicate,resizeGrid,safeCheck,objectTypes,validateProp})
})(typeof module!=='undefined'?require('./core'):globalThis.Z)
