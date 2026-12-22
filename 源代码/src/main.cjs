'use strict'
const {app,protocol,BrowserWindow,ipcMain,dialog,shell,nativeImage,Menu}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const {Storage,makePlayer,playerStory}=require('./storage.cjs')
const {Encoder}=require('./video.cjs')
const A=require('./archive.cjs')
const Z=require('./core')
const {Providers}=require('./providers.cjs')
const {Bridge}=require('./bridge.cjs')
const {checkInputs}=require('./originals.cjs')
app.setName('扎啤医院模板')
app.setAppUserModelId('ZhaPi.Studio')
app.disableHardwareAcceleration()
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('disable-component-update')
app.commandLine.appendSwitch('disable-background-timer-throttling')
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required')
protocol.registerSchemesAsPrivileged([{scheme:'zp',privileges:{standard:true,secure:true,corsEnabled:true,supportFetchAPI:true,stream:true}}])
const dev=path.basename(__dirname)==='src'
const qa=dev&&process.argv.includes('--studio-test')
const verify=!dev&&process.argv.includes('--verify-studio')
const paths={assets:dev?path.resolve(__dirname,'../assets'):path.join(__dirname,'assets'),tools:dev?path.resolve(__dirname,'../vendor'):path.resolve(__dirname,'../tools')}
const root=dev?path.resolve(__dirname,'..'):path.resolve(path.dirname(process.execPath),'..')
const localHome=path.join(process.env.LOCALAPPDATA||app.getPath('appData'),'ZhaPi')
const data=qa?path.join(root,'bench','ui-profile-'+process.pid):verify?path.join(localHome,'Checks','Preview-'+process.pid):path.join(localHome,'Studio')
fs.mkdirSync(data,{recursive:true});app.setPath('userData',data)
const readJson=(f,def)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return def}}
const pref=path.join(data,'pref.json')
const options=readJson(pref,{})
const autosave=path.join(data,'恢复.zhp')
const library=path.join(data,'个人模板')
fs.mkdirSync(library,{recursive:true})
const store=new Storage(paths.assets,path.join(paths.tools,'ffmpeg.exe'))
let providers,win,dirty=false,canQuit=false,filename='',savedExport='',job=null,bridge
const basename=f=>f?path.basename(f):''
const clean=s=>String(s||'作品').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,80)
function exportStatus(percent,label){if(!win.isDestroyed())win.webContents.send('progress',{percent,label})}
function welcome(){
 return {library:store.library({resources:[]}),restore:fs.existsSync(autosave),templates:fs.readdirSync(library).filter(f=>f.endsWith('.zht')).map(f=>path.basename(f,'.zht')),providers:providers.info(),connected:bridge.enabled}
}
function handler(name,f){
 ipcMain.handle(name,async(e,...args)=>{
  if(e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw Error('无效的窗口请求')
  return f(...args)
 })
}
function openProject(f,isCopy=false){
 if(!f||!['.zhp','.zht'].includes(path.extname(f).toLowerCase()))throw Error('请选择 .zhp 或 .zht 文件')
 if(fs.statSync(f).size>1200000000)throw Error('工程文件过大')
 const ret=store.open(fs.readFileSync(f))
 filename=f.toLowerCase().endsWith('.zht')||isCopy?'':f;dirty=false
 return {...ret,name:basename(filename)}
}
async function chooseOutput(name,ext,title){
 const group=['exe','mp4'].includes(ext)?'media':'projects'
 const directory=path.resolve(root,'..',group==='media'?'成品':'分段工程保存')
 const folder=[options[group],directory,options.folder,app.getPath('documents')].find(s=>s&&fs.existsSync(s))
 const q=await dialog.showSaveDialog(win,{title,defaultPath:path.join(folder,clean(name)+'.'+ext),filters:[{name:title,extensions:[ext]}],properties:['showOverwriteConfirmation','createDirectory','dontAddToRecent']})
 if(q.canceled||!q.filePath)return null
 let f=q.filePath
 if(path.extname(f).toLowerCase()!=='.'+ext){
  f+='.'+ext
  if(fs.existsSync(f)&&dialog.showMessageBoxSync(win,{type:'question',buttons:['取消','覆盖'],defaultId:0,message:'文件已存在，是否覆盖？',detail:basename(f)})!==1)return null
 }
 const systemFiles=[process.execPath,store.ffmpeg,path.join(paths.tools,'ffprobe.exe'),path.join(paths.tools,'Playback.exe'),path.join(root,'扎啤医院模板.exe'),path.join(root,'ZhaPiMCP.exe')]
 if(systemFiles.some(v=>path.resolve(v).toLowerCase()===path.resolve(f).toLowerCase()))throw Error('请选择新的输出文件')
 options[group]=path.dirname(f)
 A.writeAtomic(pref,Buffer.from(JSON.stringify(options)))
 return f
}
function closeJob(){
 const j=job;job=null
 if(j){j.abort.abort();j.encoder?.cancel()}
}
function bind(){
 handler('boot',welcome)
 handler('initial',()=>{const f=process.argv.find(k=>/\.zh[pt]$/i.test(k)&&path.isAbsolute(k));return f?openProject(f):null})
 handler('dirty',v=>{dirty=!!v})
 handler('save',async(p,mode='save')=>{
   const template=mode==='template'||mode==='personal',pack=mode==='pack'
   let f=mode==='save'&&filename?filename:null
   if(mode==='personal'){
     f=path.join(library,clean(p.name)+'.zht')
     if(fs.existsSync(f)&&dialog.showMessageBoxSync(win,{type:'question',buttons:['取消','覆盖'],message:'个人模板已存在，是否覆盖？',detail:basename(f)})!==1)return
   }
   if(!f)f=await chooseOutput(p.name+(pack?' · 已打包':''),template?'zht':'zhp',template?'另存模板':pack?'打包工程':'保存工程')
   if(!f)return null
   A.writeAtomic(f,store.saveBuffer(p,pack))
   if(!template&&!pack){filename=f;dirty=false;if(fs.existsSync(autosave))fs.unlinkSync(autosave)}
   return {name:basename(f),templates:welcome().templates}
 })
 handler('autosave',p=>{if(dirty)A.writeAtomic(autosave,store.saveBuffer(p))})
 handler('discard',()=>{filename='';dirty=false;store.cached=null;store.files.clear();store.personal.clear();if(fs.existsSync(autosave))fs.unlinkSync(autosave);return welcome()})
 handler('recover',()=>openProject(autosave,true))
 handler('open',async template=>{
   if(template){
     if(!welcome().templates.includes(template))throw Error('模板不存在')
     return openProject(path.join(library,template+'.zht'),true)
   }
   const directory=path.resolve(root,'..','分段工程保存')
   const r=await dialog.showOpenDialog(win,{title:'打开工程或模板',defaultPath:options.projects||(fs.existsSync(directory)?directory:undefined),properties:['openFile'],filters:[{name:'扎啤医院模板',extensions:['zhp','zht']}]})
   if(!r.canceled)return openProject(r.filePaths[0])
 })
 async function importFiles(kind,replace=null){
   const extensions=kind==='image'?['png','jpg','jpeg','bmp','webp']:kind==='audio'?['wav','mp3','flac','ogg','aac','m4a']:['png','jpg','jpeg','bmp','webp','wav','mp3','flac','ogg','aac','m4a']
   const q=await dialog.showOpenDialog(win,{title:replace?'重新定位或替换 '+replace.name:'导入素材',properties:replace?['openFile']:['openFile','multiSelections'],filters:[{name:'支持的素材',extensions}]})
   const result=[]
   if(!q.canceled)for(const f of q.filePaths)result.push(await store.add(f,nativeImage,replace))
   return result
 }
 handler('import',kind=>importFiles(kind))
 handler('replace',id=>{const old=store.personal.get(id);if(!old)throw Error('请选择个人素材');return importFiles(old.kind,old)})
 handler('relink',async id=>{
   const old=store.base.find(a=>a.id===id)
   if(!old)throw Error('没有对应的资源')
   const r=await dialog.showOpenDialog(win,{title:'选择完整素材库的 assets 目录',properties:['openDirectory']})
   if(r.canceled)return
   const keys=[old.src,old.thumb,old.raw,...(old.motion?.files||[])].filter(Boolean)
   const found=new Map()
   for(const key of keys){
    const f=path.join(r.filePaths[0],key)
    if(!fs.existsSync(f))throw Error('未找到 '+key)
    const b=fs.readFileSync(f)
    if(key===old.src&&old.hash&&A.digest(b)!==old.hash)throw Error('文件摘要与默认库不符')
    found.set(key,b)
   }
   for(const [k,v] of found)store.files.set(k,v)
   return {...old,missing:false}
 })
 handler('inputFolder',async select=>{
   let f=options.originals||path.join(root,'..','素材')
   if(select){
    const q=await dialog.showOpenDialog(win,{title:'选择五个原片所在的素材目录',properties:['openDirectory']})
    if(q.canceled)return null
    f=options.originals=q.filePaths[0];A.writeAtomic(pref,Buffer.from(JSON.stringify(options)))
   }
   return checkInputs(f,paths)
 })
 handler('audio',async p=>{
    const result=await store.sound(p)
    return result?{url:'zp://asset/mix.wav?v='+result.version,overloads:result.overloads}:null
 })
 handler('prepare',async(p,type,settings)=>{
   if(job)throw Error('已有导出任务')
   if(!['mp4','exe'].includes(type))throw Error('格式无效')
   store.check(p);Z.assertValid(p,store.library(p).filter(a=>!p.resources.some(q=>q.id===a.id)))
   const f=await chooseOutput(settings.name||p.name,type,type==='exe'?'导出独立播放 EXE':'导出 MP4')
   if(!f)return false
   const j=job={type,p,file:f,abort:new AbortController()}
   try{
    exportStatus(.01,'准备声音')
    j.mix=await store.sound(p,j.abort.signal)
    if(j.abort.signal.aborted)throw Error('已取消')
    if(type==='mp4')j.encoder=new Encoder(store.ffmpeg,f,{...settings,duration:p.duration},j.mix?.out||require('./audio.cjs').wave(48*p.duration),exportStatus)
    return true
   }catch(e){const cancelled=j.abort.signal.aborted;if(job===j)closeJob();if(cancelled)return false;throw e}
 })
 handler('frame',(n,b)=>{if(!job?.encoder)throw Error('导出已取消');job.encoder.frame(n,b)})
 handler('finish',async()=>{
   const j=job
   if(!j?.encoder)throw Error('导出已取消')
   try{const result=await j.encoder.finish();savedExport=j.file;return {...result,name:basename(savedExport),overloads:j.mix?.overloads}}
   finally{if(job===j)job=null}
 })
 handler('exe',async()=>{
   const j=job
   if(!j||j.type!=='exe')throw Error('导出已取消')
   try{
    exportStatus(.35,'整理播放资源');const body=playerStory(store,j.p,j.mix)
    exportStatus(.72,'封装离线运行时');await new Promise(resolve=>setTimeout(resolve,80))
    if(j.abort.signal.aborted)throw Error('已取消')
    makePlayer(j.file,paths.tools,__dirname,paths.assets,body)
    savedExport=j.file
    return {name:basename(savedExport),size:fs.statSync(savedExport).size,overloads:j.mix?.overloads}
   }finally{if(job===j)job=null}
 })
 handler('cancel',closeJob)
 handler('showFile',()=>{if(savedExport)shell.showItemInFolder(savedExport)})
 handler('providers',()=>providers.info())
 handler('models',name=>providers.models(name))
 handler('configure',(name,values)=>providers.set(name,values))
 handler('chat',(name,request)=>providers.ask(name,request))
 handler('connect',async flag=>{if(flag)await bridge.start();else bridge.stop();return bridge.enabled})
 handler('docs',()=>shell.openPath(path.join(root,'使用说明.html')))
 handler('quit',discard=>{canQuit=true;if(discard&&fs.existsSync(autosave))fs.unlinkSync(autosave);win.close()})
}
async function start(){
 providers=new Providers(data)
 protocol.handle('zp',req=>A.assetResponse(req,key=>store.get(key)))
 win=new BrowserWindow({width:1510,height:1000,minWidth:1000,minHeight:670,autoHideMenuBar:true,title:'扎啤医院模板',show:false,backgroundColor:'#15181d',icon:path.join(__dirname,'logo.png'),webPreferences:{offscreen:verify||(qa&&process.argv.includes('docs')),preload:path.join(__dirname,'preload.cjs'),devTools:dev,nodeIntegration:false,contextIsolation:true,sandbox:true,backgroundThrottling:false}})
 win.removeMenu();A.lockWindow(win)
 bridge=new Bridge(win,providers)
 bind()
 win.on('close',e=>{if(!canQuit&&(dirty||job)){e.preventDefault();win.webContents.send('closing',{exporting:!!job})}})
 win.on('closed',()=>{bridge.stop();closeJob()})
 win.webContents.on('render-process-gone',(_,d)=>{if(!qa&&!verify)dialog.showErrorBox('窗口意外关闭','请重启并恢复最近工程。'+d.reason);app.exit(1)})
 win.once('ready-to-show',()=>{if(!qa&&!verify){win.maximize();win.show()}})
 if(qa)require('../tests/studio.cjs')({win,store,dialog,app,root,bridge,providers})
 await win.loadFile(path.join(__dirname,'index.html'))
 if(verify){
   win.webContents.setAudioMuted(true)
   const dir=path.join(localHome,'Checks')
   const timer=setTimeout(()=>app.exit(8),90000)
   const wc=win.webContents
   const check=await wc.executeJavaScript(`(async()=>{
     for(let n=0;!U.initialized&&n<500;n++)await new Promise(r=>setTimeout(r,50))
     if(!U.initialized)throw Error('启动超时')
     await U.inputPending
     await Promise.all([...document.images].map(i=>i.decode()))
     const groups=U.state.page.objects.filter(o=>o.cells).map(o=>({name:o.name,n:o.cells.length,cols:o.cols,rows:o.rows,no:o.cells.map(c=>c.no)}))
     const warnings=await preflight(false)
     await document.fonts.ready
     const thumbs=[...document.querySelectorAll('.media-grid img')]
     await Promise.all(thumbs.map(i=>i.decode()))
     if(thumbs.length!==38||thumbs.some(i=>!i.complete||!i.naturalWidth))throw Error('素材缩略图未完整载入')
     return {name:P().name,library:lib().length,font:document.fonts.check('750 24px NotoSC'),background:P().canvas.palette.bg,groups,images:document.images.length,missing:[...U.missing],sources:U.inputReport.map(s=>({name:s.name,ok:s.ok})),warnings}
   })()`)
   wc.invalidate()
   await new Promise(resolve=>setTimeout(resolve,950))
   const snap=await wc.capturePage(undefined,{stayHidden:true,stayAwake:true})
   fs.writeFileSync(path.join(dir,'studio.png'),snap.toPNG())
   const valid=check.library===74&&check.font&&check.groups.length===2&&check.groups.every(g=>g.n===6&&g.cols===3)&&check.background==='#e0f6fa'&&!check.missing.length&&!check.warnings.some(w=>w.level==='error')
   const info={...check,ok:valid,versions:process.versions,platform:process.platform,arch:process.arch,docs:fs.existsSync(path.join(root,'使用说明.html')),ffmpeg:fs.existsSync(store.ffmpeg)}
   fs.writeFileSync(path.join(dir,'studio.json'),JSON.stringify(info,null,2))
   clearTimeout(timer);app.exit(valid?0:4)
 }
}
if(!qa&&!verify&&!app.requestSingleInstanceLock()){app.quit()}
else{
 app.on('second-instance',(_,args)=>{
   if(!win)return
   if(win.isMinimized())win.restore()
   win.focus()
   const f=args.find(x=>/\.zh[pt]$/i.test(x)&&path.isAbsolute(x))
   if(!f)return
   if(dirty||job){dialog.showMessageBox(win,{message:'请先保存正在编辑的工程或结束导出，再打开其他作品。'});return}
   try{win.webContents.send('loadFile',openProject(f))}catch(e){dialog.showErrorBox('无法打开',e.message)}
 })
 app.whenReady().then(start).catch(e=>{if(qa||verify)console.error(e);else dialog.showErrorBox('无法启动',e.message);app.exit(1)})
 app.on('window-all-closed',()=>app.quit())
}
