'use strict'
const {spawn}=require('node:child_process')
const rate=48000
function run(binary,args,input,limit=512*1024*1024,signal){
 return new Promise((resolve,reject)=>{
   const ps=spawn(binary,['-hide_banner','-loglevel','error','-nostats','-threads','2',...args],{windowsHide:true,stdio:['pipe','pipe','pipe'],signal})
   let bytes=[],size=0,msg='',done=false
   ps.stdout.on('data',b=>{size+=b.length;if(size>limit){ps.kill();reject(Error('声音解码结果过大，请裁短素材'));return}bytes.push(b)})
   ps.stderr.on('data',b=>{if(msg.length<2048)msg+=b.toString()})
   ps.on('error',reject);ps.stdin.on('error',()=>{})
   ps.on('close',code=>{if(done)return;done=true;if(code!==0)reject(Error(msg||'音频处理已取消'));else resolve(Buffer.concat(bytes,size))})
   ps.stdin.end(input)
 })
}
function wave(len){
 const b=Buffer.alloc(44+len*4)
 b.write('RIFF',0);b.writeUInt32LE(36+len*4,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20)
 b.writeUInt16LE(2,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);b.writeUInt16LE(4,32)
 b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(len*4,40)
 return b
}
function filters(s){
 const f=['aresample=48000','atrim=start_sample='+Math.round(s.inMs*48)+':end_sample='+Math.round(s.outMs*48),'asetpts=PTS-STARTPTS']
 const shift=2**(s.pitch/12)
 if(s.pitch)f.push('asetrate='+Math.round(rate*shift),'aresample=48000')
 let tempo=s.speed/shift
 while(tempo>2){f.push('atempo=2');tempo/=2}
 while(tempo<.5){f.push('atempo=0.5');tempo*=2}
 if(Math.abs(tempo-1)>.000001)f.push('atempo='+tempo.toFixed(8))
 return f.join(',')
}
async function mix(binary,plan,duration,read,signal,progress=()=>{}){
 const count=Math.round(duration*48)
 if(!Number.isSafeInteger(count)||count<=0||count>rate*3600)throw Error('本机混音长度需在 1 小时内，可分段导出')
 const out=wave(count),pcm=new Int16Array(out.buffer,out.byteOffset+44,count*2)
 // Render from the shared sample plan. Accumulate only the occupied 1 s blocks.
 const blocks=new Map(),cache=new Map()
 let bytes=0,done=0,overloads=0
 for(const s of plan){
   if(signal?.aborted)throw Error('已取消')
   const filter=filters(s),key=s.assetId+filter
   let raw=cache.get(key)
   if(!raw){
     const input=read(s.assetId)
     if(!input)throw Error('声音文件缺失 '+s.assetId)
     const data=await run(binary,['-protocol_whitelist','pipe','-i','pipe:0','-vn','-sn','-af',filter,'-ar','48000','-ac','2','-f','f32le','pipe:1'],input,720*1024*1024,signal)
     raw=new Float32Array(data.buffer,data.byteOffset,data.length/4)
     if(bytes+data.length<96*1024*1024){cache.set(key,raw);bytes+=data.length}
   }
   const start=Math.round(s.atMs*48),off=Math.round(s.cursor*48),len=Math.min(Math.round(s.length*48),raw.length/2-off,count-start)
   if(start<0||off<0||len<0||!Number.isFinite(len))throw Error('声音范围无效 '+s.id)
   const fin=s.fadeIn*48,fout=s.fadeOut*48,total=s.full*48,fall=(s.stopFade||0)*48
   for(let i=0;i<len;){
     const pos=start+i,block=Math.floor(pos/rate)
     if(!blocks.has(block))blocks.set(block,new Float32Array(rate*2))
     const target=blocks.get(block),end=Math.min(len,(block+1)*rate-start)
     for(let j=(pos-block*rate)*2;i<end;i++,j+=2){
       let gain=s.gain
       if(fin>0)gain*=Math.min(1,(off+i)/fin)
       if(fout>0)gain*=Math.min(1,Math.max(0,(total-off-i)/fout))
       if(fall>0)gain*=Math.min(1,(len-i)/fall)
       target[j]+=raw[(i+off)*2]*gain;target[j+1]+=raw[(i+off)*2+1]*gain
     }
   }
   progress(++done,plan.length)
 }
 for(const [k,b] of blocks){
  const p=k*rate*2,max=Math.min(b.length,pcm.length-p)
  for(let i=0;i<max;i++){
   const v=b[i];if(Math.abs(v)>1)overloads++
   pcm[p+i]=Math.round(Math.max(-1,Math.min(1,v))*32767)
  }
 }
 return {out,overloads}
}
async function importAudio(binary,buf,signal){
 const flac=await run(binary,['-protocol_whitelist','pipe','-i','pipe:0','-map','0:a:0','-vn','-ac','2','-ar','48000','-sample_fmt','s32','-c:a','flac','-f','flac','pipe:1'],buf,300*1024*1024,signal)
 const raw=await run(binary,['-protocol_whitelist','pipe','-i','pipe:0','-ac','1','-ar','4000','-f','s16le','pipe:1'],flac,80*1024*1024,signal)
 const pcm=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2)
 const peaks=[]
 for(let i=0;i<400;i++){
    let high=0
    for(let j=Math.floor(pcm.length*i/400);j<Math.floor(pcm.length*(i+1)/400);j++)high=Math.max(high,Math.abs(pcm[j]))
    peaks.push(Math.round(high/32.768)/1000)
 }
 return {bytes:flac,peaks,duration:Math.floor(pcm.length/4)}
}
module.exports={mix,importAudio,run,wave,filters}
