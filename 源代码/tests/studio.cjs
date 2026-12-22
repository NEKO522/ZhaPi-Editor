'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const delay=ms=>new Promise(r=>setTimeout(r,ms))
module.exports=function studio({win,app,dialog,store,bridge,providers,root}){
 const wc=win.webContents,bench=path.join(root,'bench')
 wc.setAudioMuted(true)
 const run=s=>wc.executeJavaScript(s,true)
 const errors=[],results=[]
 wc.on('console-message',e=>{if(e.level==='error')errors.push(e.message);console.log('renderer',e.level,e.message,e.sourceId,e.lineNumber)})
 async function shot(name){
  wc.invalidate()
  await delay(1150)
  const b=await wc.capturePage(undefined,{stayHidden:true,stayAwake:true})
  fs.writeFileSync(path.join(bench,name+'.png'),b.toPNG())
 }
 const check=async (name,s)=>{const v=await run(s);assert.ok(v,name);console.log('OK',name);results.push(name)}
 const poll=async(s,n=100)=>{while(n--){if(await run(s))return;await delay(100)}throw Error('timeout '+s)}
 const click=async s=>{await run('document.querySelector('+JSON.stringify(s)+').click()');await delay(110)}
 const test={win,wc,app,dialog,store,bridge,providers,root,bench,run,shot,check,poll,click,delay,results,errors}
 const timer=setTimeout(()=>{console.error('timeout');app.exit(9)},process.argv.includes('continuous')?610000:300000)
 wc.once('did-finish-load',async()=>{
  try{
   await poll('typeof U!=="undefined" && !!U.initialized')
   if(process.argv.includes('continuous')){await require('./continuous.cjs')(test);app.exit(0);return}
   if(process.argv.includes('docs')){await require('./screens.cjs')(test);app.exit(0);return}
   await shot('studio')
   await check('默认医院模板',`P().template==='case2' && U.state.page.objects.filter(g=>g.cells).every(g=>g.cells.length===6)&&$('#picture').width===720`)
   console.log('dimensions',await run(`[innerWidth,innerHeight,...['#left','#picture','#right','#timeline'].map(q=>[q,$(q).clientWidth,$(q).clientHeight,$(q).scrollWidth,$(q).scrollHeight])]`))
   if(process.argv.includes('smoke')){
    await run(`selectObject("p1.clinic.c02");true`);await shot('studio-cell')
    win.setContentSize(1180,720);await delay(250)
    await shot('studio-small')
   }else await require('./interactions.cjs')(test)
   const tag=['io','base','smoke','api'].find(s=>process.argv.includes(s))
   fs.writeFileSync(path.join(bench,'studio-report'+(tag?'-'+tag:'')+'.json'),JSON.stringify({results,errors},null,2))
   console.log('Studio OK',results.length,'errors',errors.length)
   clearTimeout(timer);app.exit(errors.length?3:0)
  }catch(e){console.error('FAIL',e.stack);try{console.log('UI',await run(`document.body.innerText.slice(-800)`));await shot('studio-failure')}catch{}app.exit(1)}
 })
}
