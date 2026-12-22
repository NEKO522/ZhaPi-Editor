'use strict'
const {app,BrowserWindow}=require('electron')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{fileURLToPath}=require('node:url')
const root=path.resolve(__dirname,'..'),out=path.join(root,'bench'),folder=path.resolve(process.argv[2]||path.join(root,'release'))
const published=Boolean(process.argv[2])
app.disableHardwareAcceleration()
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required')
app.setPath('userData',path.join(out,'manual-test'))
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1320,height:920,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false,offscreen:true}})
 const wc=w.webContents
 const timer=setTimeout(()=>app.exit(8),95000)
 wc.setAudioMuted(true)
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 const run=code=>wc.executeJavaScript(code,true)
 const results=[]
 const errors=[]
 wc.on('console-message',e=>{if(e.level==='error')errors.push(e.message.slice(0,100))})
 for(const [name,sub] of [['使用说明','编辑器'],['案例时间对照','说明与验收'],['验收报告','说明与验收']]){
  await w.loadFile(path.join(folder,sub,name+'.html'))
  const info=await run(`(async()=>{
   for(const el of document.querySelectorAll('details'))el.open=true
   for(const img of document.images)img.loading='eager'
   await Promise.all([...document.images].map(x=>x.decode()))
   const links=[...document.querySelectorAll('[href],[src],[poster]')].flatMap(x=>[x.href,x.src,x.poster].filter(v=>typeof v==='string'&&v.startsWith('file:')))
   const bad=[...document.querySelectorAll('a[href^="#"]')].filter(x=>!document.getElementById(x.hash.slice(1))).map(x=>x.hash)
   return {images:document.images.length,links,bad,title:document.title,overflow:document.documentElement.scrollWidth-innerWidth}
  })()`)
  assert(!info.bad.length,'页面内跳转无效 '+info.bad)
  assert(info.overflow<2,'页面宽度 '+info.overflow)
  for(const url of info.links){
   const file=fileURLToPath(url)
   if(!published&&path.dirname(file)===path.join(folder,'素材'))continue
   assert(fs.existsSync(file),file)
  }
  const result={name,images:info.images,links:info.links.length,overflow:info.overflow,play:[]}
  await run("window.scrollTo(0,0);true")
  wc.invalidate();await wait(420)
  fs.writeFileSync(path.join(out,'manual-'+name+'.png'),(await wc.capturePage()).toPNG())
  if(name==='使用说明'){
   result.play=await run(`(async()=>{
    const a=[]
    for(const v of document.querySelectorAll('video')){v.muted=true;await v.play();v.pause();a.push({duration:v.duration,width:v.videoWidth,height:v.videoHeight})}
    return a
   })()`)
   assert.equal(result.play.length,2)
   assert(result.play.every(x=>x.duration===14.5&&x.width===720&&x.height===960))
  }
  if(name==='案例时间对照'){
   assert.equal(result.images,81)
   result.play=await run(`(async()=>{
    const r=[]
    const v=document.querySelector('video');v.muted=true
    for(const b of document.querySelectorAll('[data-file]')){
     const done=new Promise((resolve,reject)=>{
       const timer=setTimeout(()=>reject(Error('定位超时')),4200)
       v.addEventListener('playing',()=>{clearTimeout(timer);resolve()},{once:true})
     })
     b.click();await done;v.pause()
     r.push({target:+b.dataset.seconds,at:v.currentTime,width:v.videoWidth})
     document.querySelector('#close').click();await new Promise(resolve=>setTimeout(resolve,60))
    }
    return r
   })()`)
   assert.equal(result.play.length,20)
   assert(result.play.every(x=>Math.abs(x.at-x.target)<.4&&x.width===720),JSON.stringify(result.play))
  }
  w.setContentSize(420,850);await wait(200)
  result.small=await run('document.documentElement.scrollWidth-innerWidth')
  w.setContentSize(1320,920);await wait(200)
  console.log(name,result.images,result.links,result.play.length,result.small);results.push(result)
 }
 fs.writeFileSync(path.join(out,'manual-verified.json'),JSON.stringify({published,results,errors},null,2))
 if(errors.length)throw Error(errors.join('|'))
 clearTimeout(timer);app.exit(0)
}).catch(e=>{console.error(e.stack);app.exit(1)})

