'use strict'
const U={h:null,base:[],sel:[],tab:'assets',right:'prop',assetTab:'base',assetId:'',kind:'image',filter:'',page:'',eventId:'',clips:[],evs:[],clipId:'',dirty:false,file:'',prefs:getLocal('studio-ui',{}),mode:'auto',zoom:0,story:null,context:null,ready:false,loop:null,scroll:0,errors:[],inputReport:[],templates:[],session:null,saving:0,at:0,snap:true,scale:0,expanded:new Set(),linked:true,playingAudio:false,preview:false,renderKey:'',message:[],activeCommand:'',progress:null,magnet:true,saveSeq:0}
const P=()=>U.h.p
const tNow=()=>Math.min(P().duration-1,U.clock.time)
const lib=()=>[...U.base,...P().resources].map(a=>U.missing?.has(a.id)?{...a,missing:true}:a)
const asset=id=>lib().find(a=>a.id===id)
const assetUrl=path=>'zp://asset/'+path
const ref=(id=U.sel.at(-1))=>Z.index(P()).get(id)
const currentEvent=()=>P().events.find(e=>e.id===U.eventId)
const currentClip=()=>P().clips.find(e=>e.id===U.clipId)
const currentPage=()=>Z.getPage(P(),U.page)||U.state?.page||P().pages[0]
const atTime=()=>U.mode==='event'||(U.mode==='auto'&&U.clock.time>0)
const getRuntime=id=>U.state?.refs.get(id)
const getTimeRef=id=>atTime()?getRuntime(id)||ref(id):ref(id)
const getSelection=()=>getTimeRef(U.sel.at(-1))
const activeImage=()=>asset(U.assetId)
const fmt=t=>Z.time(Math.max(0,t))
const modes=[['auto','自动'],['base','初始状态'],['event','此刻事件']]
const layerNames={grid:'分区',text:'文本',image:'插图',line:'分隔线',counter:'计数器',notice:'通知条',clock:'时钟',legend:'图例',effect:'特效'}
const typeIcon=k=>({grid:'grid',text:'text',image:'image',line:'line',clock:'clock',counter:'adjust',notice:'file',legend:'assets',effect:'magic'})[k]||'diamond'
const settle=fn=>Promise.resolve().then(fn).catch(fail)
function selectObject(id,multi=false){
 if(U.clock.playing)U.clock.pause()
 U.right='prop';U.eventId='';U.clipId='';U.evs=[];U.clips=[]
 U.sel=id?(multi?(U.sel.includes(id)?U.sel.filter(x=>x!==id):[...U.sel,id]):[id]):[]
 if(ref()?.parent)U.expanded.add(ref().parent.id)
 inspectPanel();if(U.tab==='layers')leftPanel();drawOverlay();highlightTracks();viewerBar()
}
function chooseEvent(id,multi=false,seek=true){
 U.clock.pause();U.right='event';U.clipId='';U.clips=[]
 U.evs=multi?(U.evs.includes(id)?U.evs.filter(x=>x!==id):[...U.evs,id]):[id];U.eventId=U.evs.at(-1)||''
 const e=currentEvent(),targets=e?e.actions.map(a=>a.target).filter(k=>ref(k)&&ref(k).o!==ref(k).page):[]
 U.sel=targets.length?[targets.find(k=>ref(k).parent)||targets[0]]:[]
 if(e&&seek)jump(e.atMs,false)
 inspectPanel();drawOverlay();highlightTracks();viewerBar()
}
function chooseClip(id,multi=false,seek=true){
 U.clock.pause();U.right='prop';U.eventId='';U.evs=[];U.sel=[]
 U.clips=multi?(U.clips.includes(id)?U.clips.filter(x=>x!==id):[...U.clips,id]):[id];U.clipId=U.clips.at(-1)||''
 if(currentClip()&&seek)jump(currentClip().atMs,false)
 inspectPanel();highlightTracks();drawOverlay();viewerBar()
}
function change(label,fn,ignore=false){
 U.clock.pause()
 U.h.lib=U.base
 return U.h.change(label,fn,ignore||U.missing.size>0||U.allowRange)
}
function markDirty(v){
 U.dirty=v
 desktop.dirty(v).catch(fail)
 header()
}
function modified(label){
 const p=P()
 U.clock.duration=p.duration;U.clock.time=Math.min(U.clock.time,p.duration)
 const map=Z.index(p);U.sel=U.sel.filter(id=>map.has(id))
 if(!currentClip()){U.clips=[];U.clipId=''}
 if(!currentEvent()){U.evs=[];U.eventId=''}
 if(!map.has(U.page))U.page=''
 U.dirty=true;desktop.dirty(true).catch(fail)
 U.errors=[];U.renderKey=''
 U.r.setLibrary(lib())
 const revision=U.h.revision
 U.r.prepare(p).then(()=>{if(U.h.revision===revision)paint(U.clock.time,true)}).catch(fail)
 refresh(true)
 clearTimeout(U.saving)
 if(!U.recoveryPending)U.saving=setTimeout(()=>{if(U.dirty)desktop.autosave(P()).catch(fail)},1100)
 if(label.startsWith('撤销')||label.startsWith('重做'))toast(label)
}
async function loadProject(p,library=U.base,file='',recover=false){
 if(U.connected){
   U.connected=false
   await desktop.connect(false)
 }
 U.prompt='';U.scope='page'
 U.saveSeq++;U.preview=false;U.clock?.stopSound();$('#audition').pause()
 clearTimeout(U.saving)
 const registered=new Set(p.resources.map(r=>r.id))
 U.base=library.filter(x=>!registered.has(x.id));U.missing=new Set(library.filter(x=>x.missing).map(a=>a.id))
 U.h=new Z.History(p,U.base,modified)
 U.allowRange=Z.validate(p,U.base,false).some(x=>x.kind==='range')
 U.sel=[];U.page='';U.eventId='';U.clipId='';U.evs=[];U.clips=[];U.mode='auto';U.file=file;U.dirty=!!recover;U.errors=[]
 U.assetId='';U.assetTab='base';U.kind='image';U.filter='';U.zoom=0;U.scale=0;U.renderKey='';U.scroll=0;U.loop=null
 U.right='prop';U.tab='assets';U.expanded.clear();U.message=[];U.pendingChat=null;U.draft=null
 U.r=new Z.Renderer(lib())
 U.clock=new Z.Transport(paint,playButton);U.clock.duration=p.duration
 await U.r.prepare(p)
 U.ready=true
 refresh()
 await desktop.dirty(!!recover)
 if(U.missing.size)toast('缺少素材 '+[...U.missing].slice(0,5).join('、')+'，可在检查页定位',true)
}
function refresh(keep=false){
 header();paint(U.clock.time,true);viewerBar();leftPanel(keep);inspectPanel(keep);drawTimeline(keep);resizeCanvas()
}
function header(){
 if(!U.h)return
 $('#fileBar').innerHTML=btn('file-menu','文件','down','','reverse')+btn('templates','模板','down','','reverse')+'<i class="vline"></i>'+btn('undo','','undo','撤销 Ctrl+Z','subtle',U.h.undoList.length?'':'disabled')+btn('redo','','redo','重做 Ctrl+Y','subtle',U.h.redoList.length?'':'disabled')
 $('#docName').innerHTML=`<span class="ellipsis">${esc(P().name)}</span>${icon('pencil',13)}<small>${U.dirty?'未保存':U.file?'已保存':'可编辑副本'}</small>`
 $('#actions').innerHTML=btn('settings','','settings','工作区设置','subtle')+btn('save','保存','save','保存工程 Ctrl+S','soft')+btn('export','导出','export','导出 MP4 或独立播放 EXE','primary')
 document.title='扎啤医院模板'+(U.dirty?' · '+P().name+' *':'')
}
function viewerBar(){
 const pg=currentPage()
 $('#viewerTools').innerHTML=`<select id="pageSelect" title="查看页面，播放时按时间轴切换">${opts(P().pages.map((g,i)=>[g.id,(i+1)+'　'+g.name]),pg.id)}</select>${btn('pages','','more','页面管理')}<span class="vline"></span>${btn('add-text','文字','text','添加文本')}${btn('add-grid','分区','grid','添加分区')}${btn('object-menu','','plus','添加更多对象')}<span class="push"></span>${btn('align','','align','对齐和层级')}${btn('magnet','','magnet','画布吸附 8 像素',U.magnet?'text-on':'subtle')}${btn('lock','',''+((ref()?ref().parent?.locked??ref().o.locked:pg.objects.some(o=>o.locked))?'lock':'unlock'),ref()?'锁定或解锁选中窗口':'锁定或解锁整页')}`
 const r=ref()
 $('#viewerBottom').innerHTML=`<span class="mono">${P().canvas.width} × ${P().canvas.height}</span><span class="vline"></span><span class="ellipsis">${U.page?'单页查看':r?esc(Z.desc(r))+((r.parent?.locked??r.o.locked)?' · 已锁定':''):'画布'}</span><span class="push"></span>${btn('zoom-out','','minus','缩小','tiny')}${btn('fit',U.zoom?Math.round(U.zoom*100)+'%':'适应画布','','恢复适应画布','tiny')}${btn('zoom-in','','plus','放大','tiny')}<i class="vline"></i>${btn('large','','expand','放大预览 Tab','tiny')}`
}
function paint(t,force=false){
 if(!U.h||!U.r)return
 const p=U.draft||P()
 const s=Z.evaluate(p,t)
 if(U.page&&!U.clock.playing&&Z.getPage(s,U.page))s.page=Z.getPage(s,U.page)
 const old=U.state?.page?.id
 U.state=s
 const k=U.r.frameKey(s)
 if(force||k!==U.renderKey){
   U.liveWarnings=U.r.paint($('#picture'),s,p.canvas.width,p.canvas.height)
   U.renderKey=k;drawOverlay()
 }
 if(old!==s.page.id&&$('#pageSelect'))$('#pageSelect').value=s.page.id
 tickUI(t)
}
function jump(ms,reinspect=true){
 U.page='';U.clock.seek(ms);viewerBar()
 if(reinspect){
  U.sel=U.sel.filter(k=>ref(k)?.page.id===U.state.page.id)
  inspectPanel(true);if(U.tab==='layers')leftPanel(true);drawOverlay()
 }
}
async function play(end=null){
 if(U.clock.playing){U.clock.pause();inspectPanel(true);return}
 const token=++U.saveSeq
 U.page='';$('#audition').pause();U.preview=true;playButton()
 const clock=U.clock,p=P(),revision=U.h.revision
 try{
   const r=await desktop.audio(p)
   if(token!==U.saveSeq||p!==P()||revision!==U.h.revision||clock!==U.clock)return
   await clock.setSource(r?.url||'')
   clock.loop=U.loop||null
   if(token!==U.saveSeq||p!==P()||revision!==U.h.revision||clock!==U.clock)return
   await clock.play(end);drawOverlay()
 }catch(e){clock.pause();fail(e)}
 finally{if(token===U.saveSeq){U.preview=false;playButton()}}
}
function patchAt(p,ids,values,label,forceBase=false){
 const refs=Z.index(p)
 if(!forceBase&&atTime()){
   const revealing=values.iconId||values.label||values.destination||values.revealed
   const list=ids.map(id=>({op:refs.get(id)?.parent&&revealing?'setCell':'patch',target:id,patch:Z.clone(values)}))
   const last=p.events.find(e=>e.quick&&e.atMs===tNow()&&e.actions.map(a=>a.target).join()===ids.join())
   if(last){last.actions.forEach((a,i)=>{Object.assign(a.patch,values);if(list[i].op==='setCell')a.op='setCell'});last.enabled=true}
   else p.events.push(Z.event(tNow(),label,list,{track:refs.get(ids[0])?.parent?'cell':values.text!=null?'text':'image',quick:true,order:Math.max(20,...p.events.filter(e=>e.atMs===tNow()).map(e=>(e.order||0)+1))}))
 }else for(const id of ids){const r=refs.get(id);if(r){Object.assign(r.o,values);if(r.parent&&(values.label||values.iconId))r.o.revealed=true}}
}
function editSelection(values,label='修改属性',force=false,ids=U.sel){
 if(!ids.length)return
 change(label,p=>patchAt(p,ids,values,label,force))
}
function addEvent(actions,title='新事件',track='cell',at=tNow(),extra={}){
 const e=Z.event(at,title,actions,{track,...extra})
 change('添加事件',p=>p.events.push(e));chooseEvent(e.id)
 return e
}
function insertObject(type,settings={}){
 const pg=currentPage(),o=Object.assign(Z.newObject(type,pg.id,P().canvas),settings)
 if(o.x+o.w>P().canvas.width)o.w=Math.max(20,P().canvas.width-o.x)
 if(o.y+o.h>P().canvas.height)o.h=Math.max(20,P().canvas.height-o.y)
 change('添加'+layerNames[type],p=>Z.getPage(p,pg.id).objects.push(o))
 selectObject(o.id)
 return o
}
function addAudio(p,a,track,at=tNow(),clipOptions={}){
 if(!a||a.kind!=='audio')throw Error('找不到声音')
 const length=Math.min(a.duration,p.duration-at)
 if(length<1)throw Error('请先把播放头移到片尾前')
 const c=Z.clip(a.id,at,length,{track:track||'sfx',fadeOut:Math.min(100,length),...clipOptions})
 p.clips.push(c);return c
}
function audioOnly(id,track){
 let c
 change('添加声音',p=>{c=addAudio(p,asset(id),track)})
 chooseClip(c.id,false,false)
}
function assignAsset(id,kind='auto',target=U.sel.at(-1)){
 const a=asset(id);if(!a||a.missing)throw Error('素材缺失')
 const r=ref(target)
 if(kind==='sound'||a.kind==='audio')return audioOnly(a.kind==='audio'?a.id:paired(id),'sfx')
 if(kind==='background')return setBackground(id)
 if(!r||(!r.parent&&!['image','legend'].includes(r.o.type)))return insertObject('image',{imageId:id,name:a.name})
 if(r.o.type==='legend')return editSelection({items:[...r.o.items,id]},'添加图例',true)
 const val=r.parent?{iconId:id,revealed:true,destination:''}:{imageId:id}
 change('应用素材',p=>{
   patchAt(p,[target],val,'揭示 · '+a.name)
   const sound=paired(id)
   if((kind==='pair'||kind==='auto'&&U.linked)&&sound)addAudio(p,asset(sound),'sfx')
 })
}
function paired(id){const custom=P().pairs.find(x=>x.iconId===id);return custom?custom.audioId:asset(id)?.pair}
function setBackground(id){
 const pg=currentPage()
 if(atTime())addEvent([{op:'setBackground',target:pg.id,assetId:id}],'更换背景','image')
 else change('更换背景',p=>{Z.getPage(p,pg.id).backgroundId=id})
}
function shiftClip(p,id,t){
 const c=p.clips.find(c=>c.id===id)
 if(!c)return
 c.atMs=t
 for(const e of p.events)for(const a of e.actions)if(a.op==='playClip'&&a.clipId===id){if(t>=e.atMs)a.offsetMs=t-e.atMs;else{e.actions=e.actions.filter(q=>q!==a);delete c.trigger}}
 p.events=p.events.filter(e=>e.actions.length)
}
function shiftEvent(p,e,t){
 e.atMs=t
 for(const a of e.actions)if(a.op==='playClip'){
   const c=p.clips.find(x=>x.id===a.clipId);if(c)c.atMs=t+(a.offsetMs||0)
 }
}
function removeEvents(p,ids){
 p.events=p.events.filter(e=>!ids.includes(e.id))
 const kept=new Set(p.events.flatMap(e=>e.actions.filter(a=>a.op==='playClip').map(a=>a.clipId)))
 p.clips=p.clips.filter(c=>!c.trigger||kept.has(c.id))
}
function removeClips(p,ids){
 p.clips=p.clips.filter(c=>!ids.includes(c.id))
 for(const e of p.events)e.actions=e.actions.filter(a=>!ids.includes(a.clipId))
 p.events=p.events.filter(e=>e.actions.length)
}
function listNames(keys){return P().events.filter(e=>Z.getRefs(e).some(k=>keys.includes(k))).map(e=>fmt(e.atMs)+'　'+e.name)}
function clearFocus(){U.sel=[];U.eventId='';U.clipId='';U.evs=[];U.clips=[]}
