const {app,BrowserWindow}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const root=path.join(__dirname,'..')
const out=path.join(root,'bench')
app.setPath('userData',path.join(out,'test-profile'))
app.disableHardwareAcceleration()
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:720,height:960,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false}})
 w.webContents.on('console-message',(_,d)=>console.log(d.message||d))
 const lib=JSON.parse(fs.readFileSync(path.join(root,'assets','library.json')))
 const srcs=['core','model','templates','stories','render'].map(f=>'<script src="../src/'+f+'.js"></script>').join('\n')
 fs.writeFileSync(path.join(out,'verify.html'),'<meta charset="utf-8"><style>@font-face{font-family:NotoSC;src:url(../assets/NotoSansSC.ttf);font-weight:100 900}</style><canvas id="frame"></canvas>'+srcs)
 await w.loadFile(path.join(out,'verify.html'))
 await w.webContents.executeJavaScript('window.r=new Z.Renderer('+JSON.stringify(lib)+', f=>"../assets/"+f); true')
 const log=[]
 for(const k of ['short','case2','case1','case3','case4']){
  const times=await w.webContents.executeJavaScript('window.p=Z.build("'+k+'");r.prepare(p).then(()=>[0,...p.events.map(e=>e.atMs+860)])')
  for(const t of times){
   const [uri,warnings]=await w.webContents.executeJavaScript('(()=>{let s=Z.evaluate(p,'+t+');const warnings=r.paint(frame,s,720,960);return [frame.toDataURL(),warnings]})()')
   fs.writeFileSync(path.join(out,k+'_'+t+'.png'),Buffer.from(uri.split(',')[1],'base64'))
   if(warnings.length)log.push([k,t,warnings.map(w=>w.id+' '+w.msg)])
  }
 }
 fs.writeFileSync(path.join(out,'visual.json'),JSON.stringify(log,null,1));console.log('visual',log.length,log.slice(0,10));app.exit(0)
}).catch(e=>{console.error(e);app.exit(1)})
