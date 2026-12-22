'use strict'
const {app,BrowserWindow,ipcMain,protocol}=require('electron')
const path=require('node:path'),fs=require('node:fs')
const {Encoder}=require('../src/video.cjs')
const {Storage}=require('../src/storage.cjs')
const {assetResponse,digest}=require('../src/archive.cjs')
const {wave}=require('../src/audio.cjs')
const Z=require('../src/core')
require('../src/model');require('../src/templates');require('../src/stories')
const base=path.resolve(__dirname,'..'),vendor=path.join(base,'vendor'),out=path.join(base,'bench')
const st=new Storage(path.join(base,'assets'),path.join(vendor,'ffmpeg.exe'))
const work=process.argv.slice(2).length?process.argv.slice(2):['short']
app.disableHardwareAcceleration();app.setPath('userData',path.join(out,'render-'+process.pid))
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')
protocol.registerSchemesAsPrivileged([{scheme:'zp',privileges:{standard:true,secure:true,corsEnabled:true,stream:true,supportFetchAPI:true}}])
function long(){
 const p=Z.build('case4')
 p.name='全程同步验证';p.duration=527000
 p.events.forEach((e,i)=>e.atMs=[157700,238000,367900,473300][i])
 p.clips.forEach((e,i)=>e.atMs=[0,157700,367900,473300][i])
 const b=wave(1920)
 for(let i=0;i<1920;i++){const v=Math.round(23000*Math.sin(2*Math.PI*i/48));b.writeInt16LE(v,i*4+44);b.writeInt16LE(v,i*4+46)}
 const key='personal/test.wav'
 st.files.set(key,b);p.resources.push({id:'pulse',src:key,kind:'audio',duration:40,name:'同步测试 1 kHz',hash:digest(b)})
 for(const page of p.pages)page.objects.push({id:page.id+'.sync',name:'同步标记',x:0,y:0,w:40,h:40,type:'line',ink:'#000000',z:200})
 for(const at of [1000,259000,480000,525000]){
   Z.schedule(p,at,'同步标记',[Z.patch((at<473300?p.pages[0]:p.pages[1]).id+'.sync',{ink:'#ffffff'})],'image',{holdMs:40})
   p.clips.push(Z.clip('pulse',at,40,{gain:1,id:'mark'+at}))
 }
 return p
}
function shape(){
 const p=Z.build('short')
 const g=Z.index(p).get('p1.clinic').o
 Object.assign(g,{locked:false,x:29,y:414,w:440,h:270,shape:'polygon',points:[[.065,0],[.945,0],[1,1],[0,1]],fill:'#f4efe1',fillAlpha:.86,headerColor:'#ef9666',z:10})
 p.name='个人布局 · 梯形门诊';return p
}
function motion(){
 const p=Z.fresh('尾段动态对照 · 36')
 p.duration=13650
 p.canvas.palette.bg='#141a20'
 p.pages[0].name='动态表情'
 p.pages[0].objects.push(
   Z.text('tag','编号','36   /   片源动态',45,38,600,48,22,true,{ink:'#77e4c6'}),
   Z.text('name','标题','黑白单片镜尖牙笑脸',43,105,653,72,40,true,{ink:'#ffffff'}),
   {id:'face',name:'原始时序',type:'image',imageId:'face-36',x:46,y:184,w:628,h:628,locked:false},
   Z.text('foot','原声说明','保留原声与尾声变化',45,845,600,60,24,false,{ink:'#b6c5ca'}))
 // Sound starts approximately 124 ms earlier than the moving face at source.
 p.pages[0].objects[2].iconAt=124
 p.clips.push(Z.clip('cue-36',0,13649,{gain:.76}))
 return p
}
async function render(w,p,key){
 const start=Date.now(),fps=key==='long27'?27:key==='long30'?30:p.fps,zoom=key==='hd'?1.5:1
 const file=path.join(out,key+'.mp4')
 const packed=st.saveBuffer(p)
 fs.writeFileSync(path.join(out,key+'.zhp'),packed)
 const opened=st.open(packed)
 const source=opened.project
 Z.assertValid(source,opened.library.filter(a=>!source.resources.some(r=>r.id===a.id)))
 const mix=await st.sound(source)
 const width=Math.round(source.canvas.width*zoom),height=Math.round(source.canvas.height*zoom)
 const encoder=new Encoder(st.ffmpeg,file,{width,height,fps,duration:p.duration},mix.out)
 ipcMain.handle('chunk',(_,n,b)=>encoder.frame(n,b))
 const code=`(async()=>{
   const p=${JSON.stringify(source)},r=new Z.Renderer(${JSON.stringify(opened.library)})
   const count=await Z.frames(p,r,${width},${height},${fps},(n,v)=>renderTest.send(n,v))
   const frames=[],canvas=document.createElement('canvas')
   for(const t of [...new Set([0,...p.events.map(e=>e.atMs),Math.floor(p.duration/2),p.duration-1])]){
    const s=Z.evaluate(p,t)
    const warns=r.paint(canvas,s,${width},${height})
    const b=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
    const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('')
    frames.push({...Z.inspect(p,t),sha256,warns})
   }
   return {count,samples:frames}
 })()`
 try{
  const result=await w.webContents.executeJavaScript(code)
  console.log('rendered',key,result.count)
  const info=await encoder.finish()
  const data={key,settings:{width,height,fps,duration:p.duration},...result,...info,mixSha:digest(mix.out),overloads:mix.overloads,seconds:(Date.now()-start)/1000,videoSha:digest(fs.readFileSync(file))}
  fs.writeFileSync(path.join(out,key+'.check.json'),JSON.stringify(data,null,1));console.log('done',key,data.seconds)
 }catch(e){encoder.cancel();throw e}
 finally{ipcMain.removeHandler('chunk')}
}
app.whenReady().then(async()=>{
 protocol.handle('zp',req=>assetResponse(req,k=>st.get(k)))
 const w=new BrowserWindow({show:false,webPreferences:{preload:path.join(__dirname,'render-preload.cjs'),sandbox:true,contextIsolation:true,backgroundThrottling:false}})
 w.webContents.on('console-message',d=>{if(typeof d.message==='string')console.log(d.message.slice(0,300))})
 const srcs=['core','model','templates','stories','render','export-frames'].map(f=>'<script src="../src/'+f+'.js"></script>').join('\n')
 fs.writeFileSync(path.join(out,'encode.html'),"<meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; font-src 'self' zp:; img-src 'self' zp: data: blob:; connect-src zp:;\">"+'<style>@font-face{font-family:NotoSC;src:url(../assets/NotoSansSC.ttf);font-weight:100 900}</style>'+srcs)
 await w.loadFile(path.join(out,'encode.html'))
 const l=work.some(k=>k.startsWith('long'))?long():null
 for(const k of work){
   if(k.startsWith('long')){
     if(!st.files.has('personal/test.wav')){const b=wave(1920);for(let i=0;i<1920;i++){const v=Math.round(23000*Math.sin(2*Math.PI*i/48));b.writeInt16LE(v,i*4+44);b.writeInt16LE(v,i*4+46)}st.files.set('personal/test.wav',b)}
     await render(w,l,k)
   }else if(k==='converted')await render(w,st.open(fs.readFileSync(path.join(out,'dock-packed.zhp'))).project,k)
   else await render(w,k==='shape'?shape():k==='motion'?motion():Z.build(k==='hd'?'short':k),k)
 }
 app.exit(0)
}).catch(e=>{console.error(e.stack||e);app.exit(1)})
