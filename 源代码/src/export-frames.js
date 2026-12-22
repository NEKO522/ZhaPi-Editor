'use strict';
(function(Z){
async function frames(p,renderer,width,height,fps,send,signal,progress=()=>{}){
 const total=Math.ceil(p.duration*fps/1000),canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 let last='',unique=0
 await renderer.prepare(p)
 for(let n=0;n<total;n++){
   if(signal?.aborted)throw Error('已取消')
   const s=Z.evaluate(p,Z.atFrame(n,fps)),key=renderer.frameKey(s)
   if(last!==key){
     last=key;unique++
     const warns=renderer.paint(canvas,s)
     if(warns.some(w=>w.msg.includes('尚未载入')))throw Error('请先修复缺失的素材')
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
     if(!blob)throw Error('绘制失败，请缩小输出尺寸')
     await send(n,new Uint8Array(await blob.arrayBuffer()))
   }
   if(n%100===0){progress(n,total);await new Promise(resolve=>setTimeout(resolve,0))}
 }
 return {unique,total}
}
Z.frames=frames
})(globalThis.Z)
