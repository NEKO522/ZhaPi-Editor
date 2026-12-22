'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
module.exports=async function continuous({win,app,wc,bench,store,run,poll,delay,dialog}){
 const key=path.join(bench,'long27.zhp')
 dialog.showOpenDialog=async()=>({filePaths:[key],canceled:false})
 await run("openFile().then(()=>true)")
 assert.equal(await run('P().duration'),527000)
 const before=Date.now()
 const start=await run(`(async()=>{
   window.trackSamples={checks:[],jumps:0,paintCount:0,maxPaintGap:0,elapsedMs:0}
   const d=trackSamples,clock=U.clock,paint0=clock.paint
   const markers=[0,1000,157700,259000,367900,473300,480000,525000,526950,527000]
   let prev=0,t0
   clock.paint=t=>{
     paint0(t)
     t0??=performance.now()
     d.elapsedMs=Math.round(performance.now()-t0)
     d.maxPaintGap=Math.max(d.maxPaintGap,t-prev)
     if(t<prev)d.jumps++
     prev=t;d.paintCount++
     while(markers.length&&t>=markers[0]){
       const expected=markers.shift()
       d.checks.push({expected,actual:t,mediaTime:Math.round(clock.media.currentTime*1000),wall:d.elapsedMs,page:U.state.page.id,corner:[...$('#picture').getContext('2d').getImageData(12,12,1,1).data],...Z.inspect(P(),t)})
     }
   }
   await play();return clock.playing
 })()`)
 assert.equal(start,true)
 let ping=0
 while(await run("U.clock.playing")){
    await delay(2000)
    if(++ping%10===0)console.log('Playing',await run('U.clock.time'))
 }
 const out=await run("({...trackSamples,end:U.clock.time,mediaEnd:U.clock.media.duration})")
 out.durationWithPreparation=Date.now()-before
 fs.writeFileSync(path.join(bench,'continuous.json'),JSON.stringify(out,null,2))
 assert.equal(out.end,527000);assert.equal(out.checks.length,10);assert.equal(out.jumps,0)
 assert.notEqual(out.checks[0].page,out.checks.at(-1).page)
 assert(out.paintCount>10540,'平均刷新不足 20 次/秒')
 for(const t of [1000,259000,480000,525000]){
   const q=out.checks.find(v=>v.expected===t)
   assert(q.corner[0]>230&&q.actual-t<1000/27,'错过白色同步标记 '+t)
 }
 console.log('Completed',out.paintCount,out.elapsedMs)
}
