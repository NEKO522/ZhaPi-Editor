'use strict'
const {app,BrowserWindow}=require('electron')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..'),out=path.join(root,'bench')
app.disableHardwareAcceleration()
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required')
app.setPath('userData',path.join(out,'ledger-profile'))
app.whenReady().then(async()=>{
 const w=new BrowserWindow({width:1410,height:1050,show:false,webPreferences:{sandbox:true,contextIsolation:true,offscreen:true,backgroundThrottling:false}})
 w.webContents.setAudioMuted(true)
 const file=process.argv[2]||path.join(out,'ledger.html')
 if(!process.argv[2])fs.writeFileSync(file,fs.readFileSync(path.join(root,'docs','素材台账.html'),'utf8').replace('../编辑器/程序文件/resources/app/assets/','../assets/').replace("A:'边界试听/","A:'../docs/边界试听/"))
 w.webContents.on('console-message',e=>{if(e.level==='error')console.log(e.message)})
 await w.loadFile(file)
 const run=code=>w.webContents.executeJavaScript(code,true)
 const shot=async k=>{w.webContents.invalidate();await new Promise(r=>setTimeout(r,500));fs.writeFileSync(path.join(out,k+'.png'),(await w.webContents.capturePage()).toPNG())}
 const result=await run(`(async()=>{
  const rows=[]
  for(let i=0;i<36;i++){
   load(data[i])
   await Promise.all([...document.images].map(im=>im.decode()))
   const row={id:cur.f.id,sources:[]}
   for(const el of document.querySelectorAll('[data-a]')){
    el.click()
    const audio=$('#audio')
    await audio.play()
    if(!audio.duration||audio.duration<1)throw Error('音频时长无效 '+i)
    row.sources.push({id:el.dataset.a,seconds:audio.duration});audio.pause()
   }
   rows.push(row)
  }
  return rows
 })()`)
 assert.equal(result.length,36);assert.equal(result[8].sources.length,3)
 await run("$('#motion').click();true")
 await shot('ledger36')
 await run("load(data[8]);true")
 await shot('ledger09')
 fs.writeFileSync(path.join(out,'ledger-check.json'),JSON.stringify(result,null,2))
 console.log('OK',result.length,'entries',result.reduce((v,r)=>v+r.sources.length,0),'audio files')
 app.exit(0)
}).catch(e=>{console.error(e.stack);app.exit(1)})
