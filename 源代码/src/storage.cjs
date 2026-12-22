'use strict'
const fs=require('node:fs'),path=require('node:path')
const A=require('./archive.cjs')
const Z=require('./core')
require('./model')
const {mix,importAudio}=require('./audio.cjs')
function loadLibrary(dir){
 const lib=JSON.parse(fs.readFileSync(path.join(dir,'library.json'),'utf8'))
 for(const a of lib){
  const required=[a.src,a.raw,a.thumb,...(a.motion?.files||[])].filter(Boolean)
  a.missing=required.some(k=>!A.safeName(k)||!fs.existsSync(path.join(dir,k)))
 }
 return lib
}
const mediaKeys=a=>[a.src,a.thumb,a.raw,...(a.motion?.files||[])].filter(Boolean)
class Storage{
 constructor(assets,ffmpeg){
   this.dir=assets;this.ffmpeg=ffmpeg;this.base=loadLibrary(assets)
   this.files=new Map();this.builtins=new Set(['NotoSansSC.ttf',...this.base.flatMap(mediaKeys)]);this.personal=new Map()
   this.cached=null;this.registered=new Set(this.base.map(a=>a.id))
 }
 get(key){
   if(this.files.has(key))return this.files.get(key)
   if(key==='mix.wav'&&this.cached)return this.cached.out
   if(!A.safeName(key)||!this.builtins.has(key))return
   const f=path.join(this.dir,key)
   return fs.existsSync(f)?fs.readFileSync(f):undefined
 }
 library(p){
   const extra=p.resources||[]
   return [...this.base,...extra].map(a=>({...a,missing:mediaKeys(a).some(k=>!this.files.has(k)&&(!this.builtins.has(k)||!fs.existsSync(path.join(this.dir,k))))}))
 }
 check(p){
   Z.safeCheck(p)
   if(!Array.isArray(p.resources)||p.resources.length>10000)throw Error('项目资源清单无效')
   for(const r of p.resources){
     if(!/^[\w.-]{1,128}$/.test(r.id)||this.registered.has(r.id)||!['image','audio'].includes(r.kind)||!r.src||mediaKeys(r).some(k=>!A.safeName(k)||!k.startsWith('personal/')))throw Error('项目素材标识无效')
   }
   Z.assertValid(p,this.base,true)
 }
 open(b){
   const {data,files,bad}=A.unpack(b)
   const p=data.project
   this.check(p)
   const permitted=new Set(p.resources.flatMap(mediaKeys))
   for(const k of files.keys())if(!permitted.has(k)&&!this.builtins.has(k))throw Error('工程含有未登记素材')
   for(const a of this.base){
     if(files.has(a.src)&&a.hash&&A.digest(files.get(a.src))!==a.hash){files.delete(a.src);bad.push(a.src)}
     if(files.has(a.raw)&&a.rawHash&&A.digest(files.get(a.raw))!==a.rawHash){files.delete(a.raw);bad.push(a.raw)}
   }
   this.files=files;this.cached=null;this.personal=new Map(p.resources.map(r=>[r.id,r]))
   return {project:p,library:this.library(p),bad}
 }
 saveBuffer(p,portable=false){
   this.check(p)
   const files=new Map()
   const ids=new Set(Z.assets(p))
   for(const a of [...p.resources,...(portable?this.base.filter(a=>ids.has(a.id)):[])]){
    for(const k of mediaKeys(a)){
      const v=this.get(k)
      if(!v){if(portable)throw Error('无法打包，缺少 '+a.id);continue}
      files.set(k,v)
    }
   }
   return A.pack({project:p,portable},files)
 }
 async add(file,nativeImage,replace){
   if(fs.statSync(file).size>300*1024*1024)throw Error('请选择小于 300 MB 的文件')
   let bytes=fs.readFileSync(file),ext=path.extname(file).toLowerCase(),extra={}
   const kind=/^\.(png|jpg|jpeg|bmp|webp|gif)$/.test(ext)?'image':'audio'
   if(replace&&replace.kind!==kind)throw Error('文件类型不匹配')
   if(kind==='image'){
     let im=nativeImage.createFromBuffer(bytes)
     if(im.isEmpty())throw Error('此图像无法解码，请使用 PNG 或 JPEG')
     const {width,height}=im.getSize()
     if(width*height>36000000)throw Error('图片大于 3600 万像素')
     bytes=im.toPNG();ext='.png';extra={width,height}
   }else{
     const data=await importAudio(this.ffmpeg,bytes)
     bytes=data.bytes;ext='.flac';extra={duration:data.duration,peaks:data.peaks}
   }
   const hash=A.digest(bytes),id=replace?.id||'user-'+hash.slice(0,20)
   const key='personal/'+hash+ext
   const a={kind,src:key,id,name:path.basename(file,path.extname(file)),hash,...extra,source:path.basename(file),status:'个人导入'}
   this.files.set(key,bytes);this.personal.set(id,a);this.cached=null
   return a
 }
 async sound(p,signal,report){
   this.check(p)
   const plan=Z.audioPlan(p)
   const library=new Map(this.library(p).map(a=>[a.id,a]))
   const key=JSON.stringify([p.duration,plan,plan.map(s=>library.get(s.assetId)?.src)])
   if(this.cached?.key===key)return this.cached
   if(!plan.length){this.cached=null;return null}
   const result=await mix(this.ffmpeg,plan,p.duration,id=>{
      const a=library.get(id)
      if(!a||a.kind!=='audio')throw Error('缺少音频 '+id)
      return this.get(a.src)
   },signal,report)
   if(signal?.aborted)throw Error('已取消')
   this.cached={...result,key,version:Date.now()}
   return this.cached
 }
}
function playerStory(storage,p,mixed){
 const project=Z.clone(p)
 project.macros=[];project.pairs=[];project.layouts=[];project.palettes=[];project.resources=[]
 const actions=project.events.filter(e=>e.enabled!==false).flatMap(e=>e.actions)
 const used=new Set(actions.map(a=>a.target))
 for(const page of project.pages)page.objects=page.objects.filter(o=>!o.hidden||used.has(o.id))
 project.events=project.events.filter(e=>e.enabled!==false)
 const ids=new Set(Z.assets(project))
 const entries=[],files=new Map()
 const needsFull=new Set()
 function select(x){
  if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){
    if(['imageId','iconId','backgroundId','assetId'].includes(k))needsFull.add(v)
    else if(k!=='items')select(v)
  }
 }
 select(project.pages);select(project.events)
 for(const a of storage.library(p).filter(a=>ids.has(a.id)&&a.kind==='image')){
    const full=needsFull.has(a.id)||!a.thumb
    const item={id:a.id,kind:'image',src:full?a.src:a.thumb,thumb:a.thumb,raw:full?a.raw:undefined,motion:full?a.motion:undefined}
    for(const k of mediaKeys(item)){
     const b=storage.get(k)
     if(!b)throw Error('缺少播放素材 '+a.id)
     files.set(k,b)
    }
    entries.push(item)
 }
 if(mixed)files.set('story.wav',mixed.out)
 return A.pack({project,library:entries,sound:!!mixed},files)
}
function makePlayer(file,tools,src,assets,story){
 const bin=fs.readFileSync(path.join(tools,'runtime.zip')),launch=fs.readFileSync(path.join(tools,'Playback.exe'))
 const content=[]
 function add(k,b){
   const name=Buffer.from(k)
   content.push(A.u32(name.length),name,A.u32(b.length),b)
 }
 add('package.json',Buffer.from(JSON.stringify({name:'zhapi-player',productName:'扎啤医院模板 · 播放',version:'1.0.0',main:'player.cjs'})))
 for(const f of ['player.cjs','player-preload.cjs','player.html','player.js','core.js','render.js','archive.cjs','transport.js'])add(f,fs.readFileSync(path.join(src,f)))
 for(const f of ['NotoSansSC.ttf','OFL.txt'])add(f,fs.readFileSync(path.join(assets,f)))
 const code=Buffer.concat(content)
 const sum=Buffer.from(A.digest(Buffer.from(A.digest(bin)+A.digest(code))))
 A.writeAtomic(file,[launch,bin,code,A.u64(bin.length),A.u64(code.length),sum,story,A.u64(story.length),A.tail])
}
module.exports={Storage,playerStory,makePlayer,loadLibrary,mediaKeys}
