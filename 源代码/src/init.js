'use strict'
function bindCommands(){
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#popup'))closeMenu()},true)
 document.addEventListener('click',e=>{
   const trigger=e.target.closest('[data-cmd]')
   if(trigger){
     const cmd=trigger.dataset.cmd
     if(!cmd||trigger.disabled)return
     e.preventDefault()
     if(trigger.closest('#popup'))closeMenu()
     settle(()=>command(cmd,trigger))
     return
   }
   const layer=e.target.closest('[data-layer]')
   if(layer){selectObject(layer.dataset.layer,e.ctrlKey||e.shiftKey);return}
   const tile=e.target.closest('[data-asset]')
   if(tile){
     U.assetId=tile.dataset.asset
     if(e.detail>1){settle(()=>assignAsset(U.assetId));return}
     for(const t of $$('[data-asset]'))t.classList.toggle('selected',t===tile)
     const top=$('.media-list')?.scrollTop||0
     const box=$('.library-foot')
     if(box){
       const old=$('.media-list')
       const temp=old.cloneNode(false)
       old.replaceWith(temp)
       renderAssets()
       temp.replaceWith(old)
       old.scrollTop=top
     }
     return
   }
 })
 document.addEventListener('dragstart',e=>{
   const tile=e.target.closest('[data-asset]')
   if(!tile)return
   e.dataTransfer.setData('application/x-zhapi',tile.dataset.asset);e.dataTransfer.effectAllowed='copy'
 })
 document.addEventListener('contextmenu',e=>{
   const tile=e.target.closest('[data-asset]')
   if(!tile)return
   e.preventDefault()
   const id=tile.dataset.asset,a=asset(id)
   U.assetId=id
   const s=a.kind==='image'?paired(id):id
   popup({x:e.clientX,y:e.clientY},[
    ...(a.kind==='image'?[['image-only:'+id,'仅用图标','image'],...(s?[['pair:'+id,'图标与配套原声','link']]:[]),['background','设为背景','page']]:[]),
    ...(s?[['listen:'+s,'试听原声','volume'],['insert-sound:'+s,'仅加入音效','wave']]:[]),
    ['source','来源与配对','file']])
 })
 $('#audition').onended=()=>{U.playingAudio=false}
 window.addEventListener('keydown',e=>{
   if($('#dialog').open||e.isComposing)return
   if(e.key==='Escape'){closeMenu();if(document.body.classList.contains('large'))settle(()=>command('large'));else if(!e.target.matches('input,textarea,select'))selectObject('');return}
   if(e.target.matches('input,textarea,select,[contenteditable]')){
     if(e.key==='Enter'&&e.target.id==='now'){e.preventDefault();settle(()=>{jump(Z.ms(e.target.value));e.target.blur()});return}
     if(e.key==='Enter'&&e.ctrlKey&&e.target.dataset.k==='prompt'){e.preventDefault();settle(()=>runAssistant());return}
     if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.target.blur();return}
     if(e.ctrlKey&&e.key.toLowerCase()==='s')e.target.blur()
     else return
   }
   if(!U.ready)return
   const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey
   let cmd=ctrl?({z:e.shiftKey?'redo':'undo',y:'redo',s:e.shiftKey?'as':'save',n:'templates',o:'open',d:'duplicate',e:'export'})[k]:
     ({' ':'play',home:'home',delete:'delete',backspace:'delete',arrowleft:'prev',arrowright:'next',e:'add-event',tab:'large'})[k]
   if(!ctrl&&k==='i'){U.inPoint=tNow();toast('循环起点 '+fmt(tNow()));return}
   if(!ctrl&&k==='o'){
    const x=U.inPoint||0,y=U.clock.time
    if(y>x+50){U.loop=[x,y];U.clock.loop=U.loop;drawTimeline(true)}else toast('请先把播放头移到入点之后',true)
    return
   }
   if(cmd){e.preventDefault();settle(()=>command(cmd))}
 })
}
async function init(){
 window.addEventListener('error',e=>toast(e.message,true))
 window.addEventListener('unhandledrejection',e=>fail(e.reason))
 const boot=await desktop.boot()
 U.providers=boot.providers;U.templates=boot.templates;U.connected=boot.connected;U.provider=getLocal('provider','GPT')
 U.inputPending=desktop.inputFolder(false).then(info=>{U.inputReport=info}).catch(()=>{})
 bindDesk();bindCanvas();bindTimeline();bindInputs();bindCommands();bindExternal()
 for(const name of ['left','right']){
   const el=$('[data-dock='+name+']')
   el.innerHTML=icon('grip');el.title='拖出面板，点击浮动或停靠'
 }
 const initFile=await desktop.initial().catch(e=>{fail(e);return null})
 if(initFile)await loadProject(initFile.project,initFile.library,initFile.name)
 else await loadProject(Z.build('case2'),boot.library)
 desktop.onprogress(d=>U.report?.(d.percent,d.label))
 desktop.onloadFile(o=>settle(()=>loadProject(o.project,o.library,o.name)))
 desktop.onclosing(async({exporting})=>{
    if(exporting){if(!await ask('正在导出','停止当前导出并关闭编辑器？','停止导出'))return;await desktop.cancel()}
    if(await continueAfterSave())await desktop.quit(true)
 })
 if(boot.restore&&!initFile){
   U.recoveryPending=true
   if(await ask('发现自动恢复工程','上次有未保存的编辑，是否立即恢复？','恢复')){
     const r=await desktop.recover()
     await loadProject(r.project,r.library,'',true);toast('已恢复，请另存为工程')
   }
   U.recoveryPending=false
 }
 U.initialized=true
}
init().catch(e=>{console.error(e.stack);toast('编辑器初始化失败 · '+e.message,true)})
